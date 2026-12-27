import type { Metadata } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { LocaleProvider } from '@/components/locale-provider'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { WhatsAppButton } from '@/components/whatsapp-button'
import { QuoteConversionSystem } from '@/components/conversion/quote-conversion-system'
import { GoogleAnalytics } from '@/components/analytics/google-analytics'
import { OrganizationJsonLd } from '@/components/seo/json-ld'
import { siteConfig } from '@/lib/site-config'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/playfair-display/600.css'
import '@fontsource/playfair-display/700.css'
import './globals.css'

const tikTokPixelId = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID
const googleAnalyticsId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
const isVercelProduction = process.env.NODE_ENV === 'production' && process.env.VERCEL === '1'

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: {
    default: 'DS CARO — Adult Incontinence Skin Care for Care Facilities | B2B OEM/ODM',
    template: '%s | DS CARO'
  },
  description: 'DS CARO supplies B2B adult incontinence skin care for nursing homes, assisted living, incontinence care distributors, and home-care channels: no-rinse cleansing, barrier protection, moisturizing lotions, and complete care kits with OEM/ODM support.',
  keywords: [
    'adult incontinence skin care',
    'incontinence barrier cream',
    'no-sting skin protectant spray',
    'no-rinse cleansing foam',
    'incontinence care supplies',
    'incontinence skin protection products',
    'nursing home skin care supplies',
    'adult barrier cream private label',
    'OEM incontinence skin care',
    'B2B care supplies',
  ],
  authors: [{ name: 'DS CARO' }],
  creator: 'DS CARO',
  publisher: 'DS CARO',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: siteConfig.siteUrl,
    siteName: 'DS CARO',
    title: 'DS CARO — Adult Incontinence Skin Care for Care Facilities',
    description: 'B2B no-rinse cleansing, barrier protection, and complete incontinence skin care kits for nursing homes, assisted living, and care distributors.',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'DS CARO — Adult Incontinence Skin Care for Care Facilities',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DS CARO — Adult Incontinence Skin Care',
    description: 'B2B adult incontinence skin care with OEM/ODM support for care facilities and distributors.',
    images: ['/opengraph-image'],
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || 'googledf00cb50a320971d',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-light-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: '/apple-icon.png',
  },
  alternates: {
    canonical: './',
    languages: {
      en: siteConfig.siteUrl,
      ja: siteConfig.siteUrl,
      de: siteConfig.siteUrl,
      es: siteConfig.siteUrl,
      fr: siteConfig.siteUrl,
      pt: siteConfig.siteUrl,
      pl: siteConfig.siteUrl,
    },
  },
  other: {
    'p:domain_verify': '',
  },
}

export const viewport = {
    themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#1A365D' },
    { media: '(prefers-color-scheme: dark)', color: '#1A365D' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="bg-background" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="text/plain" href={`${siteConfig.siteUrl}/llms.txt`} title="LLMS.txt" />
        <OrganizationJsonLd />
        {googleAnalyticsId ? <GoogleAnalytics measurementId={googleAnalyticsId} /> : null}
        {tikTokPixelId ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `
!function (w, d, t) {
  w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];
  ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"];
  ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};
  for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);
  ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};
  ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";
  ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};
  var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=r+"?sdkid="+e+"&lib="+t;
  var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};
  ttq.load('${tikTokPixelId}');
  ttq.page();
}(window, document, 'ttq');
              `
            }}
          />
        ) : null}
      </head>
      <body className="font-sans antialiased">
        <LocaleProvider>
          <div className="flex min-h-screen flex-col">
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
          <WhatsAppButton />
          <QuoteConversionSystem />
        </LocaleProvider>
        {isVercelProduction && <Analytics />}
      </body>
    </html>
  )
}
