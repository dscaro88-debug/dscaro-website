import { NextResponse } from "next/server"
import { newLeadId, saveLead, type WebsiteLead } from "@/lib/trade-store"

// Lead intake endpoint.
//
// Why this exists rather than the browser posting straight to a form service:
//
// Submissions were being accepted by the form provider and then never reaching
// anybody. The provider's notification address is tied to whichever account owns
// the form, which is invisible from the codebase and cannot be verified or
// changed from here. A salon submitting the trade account form was shown a
// success confirmation, so the failure was silent in both directions.
//
// Routing submissions through our own endpoint means:
//   * the destination is a value in this project's environment, not a mystery
//     inside someone else's account;
//   * the destination can be changed by setting an environment variable, without
//     a code change or a rebuild;
//   * every submission is logged server-side with what each delivery channel
//     actually returned.
//
// Delivery order: direct email first (the recipient is explicit and therefore
// verifiable), then the third-party form service as a fallback. Only one channel
// is used per submission, so a lead is never delivered twice.

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const DEFAULT_FORM_ENDPOINT = "https://formspree.io/f/mjgaagep"
const DEFAULT_LEAD_EMAIL = "caro@dshairbeauty.co.uk"
const SITE = "https://www.dshairbeauty.co.uk"

type ChannelResult = {
  attempted: boolean
  ok: boolean
  detail: string
}

function skipped(detail: string): ChannelResult {
  return { attempted: false, ok: false, detail }
}

// Keep only sender addresses whose domain is dshairbeauty.co.uk. Accepts both
// "Name <addr@dshairbeauty.co.uk>" and bare "addr@dshairbeauty.co.uk". Any
// other project's domain (e.g. silkroadleaf.com) is dropped so a lead can never
// leave this site under a foreign sender.
function dshairOnlySenders(candidates: string[]): string[] {
  return candidates.filter((value) => {
    const match = value.match(/<([^>]+)>/)
    const addr = (match ? match[1] : value).trim().toLowerCase()
    return addr.endsWith("@dshairbeauty.co.uk")
  })
}

/** Sends the submission as plain email via Resend. */
async function deliverByEmail(
  fields: Record<string, string>,
  subject: string
): Promise<ChannelResult> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return skipped("no RESEND_API_KEY configured")

  const to = process.env.LEAD_EMAIL || DEFAULT_LEAD_EMAIL

  // Dual recipients (2026-12-07): Zoho silently junked every trade-account
  // notification for weeks while Resend still reported "delivered". SMTP-level
  // delivery ≠ inbox placement, so notifications always go to TWO independent
  // mailboxes — the Zoho address and the Gmail backup — so one provider's spam
  // filter can never be a single point of failure again.
  const secondary = process.env.CONTACT_EMAIL || "dscaro88@gmail.com"
  const recipients = [...new Set([to.toLowerCase(), secondary.toLowerCase()])]

  // Project isolation: this site (D.S Hair & Beauty) may ONLY send from a
  // dshairbeauty.co.uk address. LEAD_FROM may still list several candidates
  // separated by "|", but any candidate NOT @dshairbeauty.co.uk is rejected by
  // dshairOnlySenders() so a lead can never go out under another project's
  // domain. The first acceptable dshairbeauty.co.uk candidate the Resend account
  // accepts is used; if none remain, email delivery fails loudly and the
  // submission falls back to the form service instead of leaking onto a foreign
  // domain.
  const fromCandidates = dshairOnlySenders(
    (process.env.LEAD_FROM || `D.S Hair & Beauty <${DEFAULT_LEAD_EMAIL}>`)
      .split("|")
      .map((value) => value.trim())
      .filter(Boolean),
  )

  if (fromCandidates.length === 0) {
    return {
      attempted: true,
      ok: false,
      detail: "no @dshairbeauty.co.uk sender configured — cross-project sender rejected",
    }
  }

  const body = Object.entries(fields)
    .filter(([key]) => !key.startsWith("_"))
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n")

  const rejections: string[] = []

  for (const from of fromCandidates) {
    const shortName = from.replace(/.*<|>.*/g, "")
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: recipients,
          reply_to: fields.email || undefined,
          subject,
          text: `${body}\n\n---\nSubmitted from ${fields.form_source || "the website"} on ${SITE}`,
        }),
      })

      if (response.ok) {
        return { attempted: true, ok: true, detail: `accepted, sent from ${shortName}` }
      }

      const payload = await response.json().catch(() => ({}))
      const detail = `HTTP ${response.status}${payload?.message ? ` — ${payload.message}` : ""}`
      rejections.push(`${shortName}: ${detail}`)

      // A rejected key fails for every candidate, so stop early.
      if (response.status === 401) {
        return { attempted: true, ok: false, detail: `API key rejected — ${detail}` }
      }
    } catch (error) {
      rejections.push(`${shortName}: network — ${String(error)}`)
    }
  }

  return { attempted: true, ok: false, detail: rejections.join(" ;; ") }
}

/** Forwards the submission to the third-party form service. */
async function deliverByFormService(
  form: FormData,
  subject: string
): Promise<ChannelResult> {
  const endpoint = process.env.LEAD_ENDPOINT || DEFAULT_FORM_ENDPOINT
  if (!endpoint.startsWith("http")) return skipped("no valid LEAD_ENDPOINT")

  const cc = process.env.LEAD_CC_EMAIL

  const send = async (withCc: boolean): Promise<ChannelResult> => {
    const payload = new FormData()
    for (const [key, value] of form.entries()) {
      if (typeof value === "string" && !key.startsWith("_") && key !== "consent") {
        payload.append(key, value)
      }
    }
    payload.set("_subject", subject)
    if (!payload.has("email")) payload.set("email", DEFAULT_LEAD_EMAIL)
    if (withCc && cc) payload.set("_cc", cc)

    // The service expects a browser origin; without it a server-side post can be
    // treated as automated traffic.
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Accept: "application/json", Origin: SITE, Referer: `${SITE}/` },
        body: payload,
      })

      if (response.ok) return { attempted: true, ok: true, detail: "accepted" }

      const detail = await response.text().catch(() => "")
      return {
        attempted: true,
        ok: false,
        detail: `HTTP ${response.status}${detail ? ` — ${detail.slice(0, 200)}` : ""}`,
      }
    } catch (error) {
      return { attempted: true, ok: false, detail: `network — ${String(error)}` }
    }
  }

  const first = await send(Boolean(cc))

  // A copy to a specific address is a paid-plan feature. If asking for one is
  // what caused the rejection, send again without it rather than losing the lead.
  if (!first.ok && cc) {
    const retry = await send(false)
    if (retry.ok) {
      return { ...retry, detail: "accepted, without the copy (_cc not available on this plan)" }
    }
  }

  return first
}

// ── Bot / abuse protection (2026-12-13) ────────────────────────────────
// This endpoint is public (the contact/trade forms live on the open website),
// so it cannot require an API key. Instead it uses three layers that never
// affect a real visitor:
//   1. honeypot  — hidden `_website` field; real browsers leave it empty,
//                  spam bots that fill every input get a silent 200.
//   2. rate limit — per-IP memory counter (60s window). Shared across serverless
//                  instances only approximately; enough to stop casual flooding,
//                  and Vercel's own WAF can be layered on top later.
// Note: a fill-time gate was deliberately NOT used — the form helper builds the
// FormData at submit time, so its timestamp cannot distinguish a human from a
// bot and would reject every real enquiry. Honeypot + rate limit never do that.
// A rejected bot gets a friendly 200 so it never learns it was blocked.
const RATE_WINDOW_MS = 60_000
const RATE_MAX = Number(process.env.LEAD_RATE_MAX || 8)
const ipHits = new Map<string, number[]>()
const RATE_MAP_CAP = 5000

// Deploy marker: lets us verify at runtime which build is live (bump on edits).
const DEPLOY_TAG = "shield-v2-20261213"

function botReject() {
  // Pretend success: the form shows the normal confirmation, the bot goes away.
  // The x-shield header is invisible to visitors but proves this build is live.
  return NextResponse.json(
    { ok: true, _shield: DEPLOY_TAG },
    { headers: { "x-shield": DEPLOY_TAG } }
  )
}

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const hits = (ipHits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS)
  if (hits.length >= RATE_MAX) {
    ipHits.set(ip, hits)
    return true
  }
  hits.push(now)
  ipHits.set(ip, hits)
  if (ipHits.size > RATE_MAP_CAP) ipHits.clear()
  return false
}

export async function POST(request: Request) {
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not read the submitted form." },
      { status: 400 }
    )
  }

  // ── bot checks (before ANY outbound email / storage work) ──
  const honeypot = String(form.get("_website") || "")
  if (honeypot.trim() !== "") return botReject()

  const ip = String(request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim()
  if (isRateLimited(ip)) return botReject()

  // Everything the visitor typed, as plain strings.
  const fields: Record<string, string> = {}
  for (const [key, value] of form.entries()) {
    if (typeof value === "string") fields[key] = value
  }

  if (!fields.name && !fields.email) {
    return NextResponse.json(
      { ok: false, error: "A name or email address is required." },
      { status: 400 }
    )
  }

  const source = fields.form_source || "website"
  const subject =
    fields._subject || `Website enquiry (${source}) — ${fields.salon_name || fields.name || "unknown"}`

  const email = await deliverByEmail(fields, subject).catch((error) => ({
    attempted: true,
    ok: false,
    detail: String(error),
  }))

  const formService = email.ok ? skipped("email delivery succeeded") : await deliverByFormService(form, subject)

  const ok = email.ok || formService.ok

  // Persist the enquiry regardless of whether any email channel accepted it.
  // Historically leads existed only as an email — when the mailbox was down or
  // the notification went to an address nobody checked, the enquiry was
  // invisible everywhere. Storing here makes every submission visible in
  // /admin/trade even if all outbound channels fail.
  let storedLeadId: string | null = null
  try {
    const lead: WebsiteLead = {
      id: newLeadId(),
      name: fields.name || "",
      salonName: fields.salon_name || fields.salonName || "",
      email: fields.email || "",
      phone: fields.phone || "",
      source,
      productInterest: fields.product_interest || fields.subject || "",
      location: fields.location || fields.city || "",
      message: fields.message || fields.notes || "",
      createdAt: Date.now(),
      status: "new",
    }
    // Skip empty submissions (defensive; the name/email check above covers most).
    if (lead.email || lead.name) {
      await saveLead(lead)
      storedLeadId = lead.id
    }
  } catch (err) {
    // Never let a storage failure change the response to the visitor — the
    // email channels are already attempted. Log it loudly instead.
    console.log(JSON.stringify({ tag: "lead-store-error", at: new Date().toISOString(), error: String(err) }))
  }

  // One line per submission, so the record survives even when no email arrives.
  console.log(
    JSON.stringify({
      tag: "lead",
      at: new Date().toISOString(),
      source,
      name: fields.name || "",
      salon: fields.salon_name || "",
      email: fields.email || "",
      phone: fields.phone || "",
      productInterest: fields.product_interest || fields.subject || "",
      ok,
      storedLeadId,
      channels: { email, formService },
    })
  )

  // The submission is safely stored, so the visitor gets a success response
  // even if both outbound channels failed. The real alert is the server-side
  // log above (storedLeadId present + channels both failed) — that is what the
  // admin dashboard now surfaces.
  const deliveredOrStored = ok || Boolean(storedLeadId)
  return NextResponse.json(
    {
      ok: deliveredOrStored,
      storedLeadId,
      channels: { email, formService },
      _shield: DEPLOY_TAG,
      hint: ok
        ? undefined
        : "Enquiry saved, but no email channel accepted it. Check RESEND_API_KEY and LEAD_ENDPOINT.",
    },
    { status: deliveredOrStored ? 200 : 502, headers: { "x-shield": DEPLOY_TAG } }
  )
}
