#!/usr/bin/env node
/**
 * Brand-isolation guard — prevents cross-project code contamination.
 *
 * Background: dscaro and dshair share a near-identical Next.js codebase. In
 * a78403be (2026-12-13) a dshair form-shield patch was copied into dscaro
 * verbatim, carrying dshair's email/domain/sender whitelist and breaking the
 * build (missing @/lib/trade-store). This guard fails the build if any
 * foreign-project brand marker appears in source files, so a future copy-paste
 * or wrong-repo commit is caught before it can ship.
 *
 * Usage: node scripts/check-brand-isolation.mjs
 * Exit 0 = clean, exit 1 = foreign brand marker found (blocks build).
 *
 * To extend: add another project's unique markers to FOREIGN_MARKERS.
 */
import fs from "node:fs"
import path from "node:path"

const ROOT = process.cwd()

// Unique markers that must NEVER appear in this repository's source.
// Keep these specific to each foreign project so they cannot false-positive
// on legitimate DS CARO content.
const FOREIGN_MARKERS = [
  { marker: "dshairbeauty.co.uk", owner: "dshair (D.S Hair & Beauty)" },
  { marker: "D.S Hair & Beauty", owner: "dshair (D.S Hair & Beauty)" },
  { marker: "dshairOnlySenders", owner: "dshair (D.S Hair & Beauty)" },
  { marker: "shield-v2-20261213", owner: "dshair (D.S Hair & Beauty)" },
  { marker: "lib/trade-store", owner: "dshair (D.S Hair & Beauty)" },
]

const SCAN_DIRS = ["app", "components", "lib", "data", "scripts", "public"]
const SCAN_EXT = new Set([".ts", ".tsx", ".js", ".mjs", ".json", ".md"])
const SKIP_DIRS = new Set(["node_modules", ".next", "_归档_旧产品线_2026-09-12"])

function* walk(dir) {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue
    const full = path.join(dir, e.name)
    if (e.isDirectory()) yield* walk(full)
    else if (SCAN_EXT.has(path.extname(e.name))) yield full
  }
}

// The guard script itself documents the markers, so skip its own file.
const selfFile = path.resolve(ROOT, "scripts/check-brand-isolation.mjs")
const hits = []

for (const d of SCAN_DIRS) {
  const base = path.join(ROOT, d)
  if (!fs.existsSync(base)) continue
  for (const file of walk(base)) {
    if (path.resolve(file) === selfFile) continue
    const text = fs.readFileSync(file, "utf8")
    const lines = text.split("\n")
    for (let i = 0; i < lines.length; i++) {
      for (const { marker, owner } of FOREIGN_MARKERS) {
        if (lines[i].toLowerCase().includes(marker.toLowerCase())) {
          hits.push({
            file: path.relative(ROOT, file),
            line: i + 1,
            marker,
            owner,
          })
        }
      }
    }
  }
}

if (hits.length > 0) {
  console.error("\n[BLOCKED] Cross-project brand contamination detected:\n")
  for (const h of hits.slice(0, 40)) {
    console.error(`  ${h.file}:${h.line}  ->  "${h.marker}" (${h.owner})`)
  }
  if (hits.length > 40) console.error(`  ... and ${hits.length - 40} more`)
  console.error(
    "\nThis repository is DS CARO. Foreign brand markers must not be committed.\n" +
      "Remove the copied files or replace hardcoded brand/email/domain with\n" +
      "siteConfig + environment variables before building.\n"
  )
  process.exit(1)
}

console.log("[OK] Brand isolation check passed — no foreign-project markers found.")
