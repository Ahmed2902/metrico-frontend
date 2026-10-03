import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import "@/modules/landing/landing.css";
import "@/modules/landing/production.css";
import "@/modules/landing/visual-polish.css";
import "@/modules/landing/visual-polish-mobile.css";
import "@/modules/landing/public-redesign.css";
import "@/modules/auth/auth-reference-premium.css";
import "@/modules/auth/auth-reference-premium-tokens.css";
import { SessionProvider } from "@/modules/session/SessionProvider";
import { DEFAULT_DESCRIPTION, getSiteUrl } from "@/modules/marketing-site/seo";

const publicSans = Geist({ subsets: ["latin"], variable: "--font-public-geist", display: "swap" });
const siteUrl = getSiteUrl();
const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Stride — Shopify Commerce & Advertising Intelligence",
    template: "%s · Stride",
  },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    "Shopify analytics",
    "commerce intelligence",
    "advertising intelligence",
    "Meta Ads analytics",
    "TikTok Ads analytics",
    "Google Ads analytics",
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
    siteName: "Stride",
    title: "Stride — Know what’s working. Know what to do next.",
    description: DEFAULT_DESCRIPTION,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Stride commerce and advertising intelligence",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Stride — Know what’s working. Know what to do next.",
    description: DEFAULT_DESCRIPTION,
    images: ["/opengraph-image"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="application/rss+xml" title="Stride Guides" href="/feed.xml" />
      </head>
      <body className={publicSans.variable} suppressHydrationWarning>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
