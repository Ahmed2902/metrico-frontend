import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "@/modules/landing/landing.css";
import "@/modules/landing/production.css";
import "@/modules/landing/visual-polish.css";
import "@/modules/landing/visual-polish-mobile.css";
import "@/modules/landing/public-redesign.css";
import "@/modules/landing/metrico-landing.css";
import "@/modules/auth/auth-reference-premium.css";
import "@/modules/auth/auth-reference-premium-tokens.css";
import { SessionProvider } from "@/modules/session/SessionProvider";
import { DEFAULT_DESCRIPTION, getSiteUrl } from "@/modules/marketing-site/seo";

const publicSans = localFont({ src: "./fonts/Manrope-Latin-Variable.woff2", variable: "--font-public-geist", display: "swap" });
const productSans = localFont({ src: "./fonts/Inter-Latin-Variable.woff2", variable: "--font-product", display: "swap" });
/* Public site type: Inter for text and headings, Instrument Serif for the hero and accent words, Commit Mono for labels. All three are open licence (OFL) and self-hosted. */
const publicSerif = localFont({
  src: [
    { path: "./fonts/InstrumentSerif-Latin-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/InstrumentSerif-Latin-400-Italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-public-serif",
  display: "swap",
});
const publicMono = localFont({
  src: [
    { path: "./fonts/CommitMono-Latin-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/CommitMono-Latin-500.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-public-mono",
  display: "swap",
  preload: false,
});
const siteUrl = getSiteUrl();
const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Metrico — Shopify Commerce & Advertising Intelligence",
    template: "%s · Metrico",
  },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    "Shopify analytics",
    "commerce intelligence",
    "advertising intelligence",
    "TikTok Purchase events",
    "AI commerce product readiness",
    "TikTok Ads analytics",
    "campaign intelligence",
    "creative analytics",
    "product ad performance",
    "inventory aware advertising",
  ],
  verification: {
    ...(googleVerification ? { google: googleVerification } : {}),
    ...(bingVerification ? { other: { "msvalidate.01": bingVerification } } : {}),
  },
  openGraph: {
    type: "website",
    siteName: "Metrico",
    title: "Metrico — Know what’s working. Know what to do next.",
    description: DEFAULT_DESCRIPTION,
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "Metrico commerce and advertising intelligence",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Metrico — Know what’s working. Know what to do next.",
    description: DEFAULT_DESCRIPTION,
    images: ["/opengraph-image.png"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {process.env.NEXT_PUBLIC_SHOPIFY_API_KEY ? <meta name="shopify-api-key" content={process.env.NEXT_PUBLIC_SHOPIFY_API_KEY} /> : null}
        <link rel="alternate" type="application/rss+xml" title="Metrico Guides" href="/feed.xml" />
      </head>
      <body className={`${publicSans.variable} ${productSans.variable} ${publicSerif.variable} ${publicMono.variable}`} suppressHydrationWarning>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
