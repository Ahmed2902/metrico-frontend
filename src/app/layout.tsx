import type { Metadata } from "next";
import "./globals.css";
import "@/modules/landing/landing.css";
import "@/modules/landing/production.css";
import "@/modules/landing/visual-polish.css";
import "@/modules/landing/visual-polish-mobile.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Northstar — Know What Deserves More",
    template: "%s · Northstar",
  },
  description:
    "Scale the right products, protect your best sellers, move budget to safer winners, and know which creatives to keep, refresh, or test next.",
  alternates: { canonical: "/" },
  keywords: ["Shopify analytics", "Meta Ads intelligence", "TikTok Ads", "inventory forecasting", "campaign intelligence", "creative analytics", "commerce intelligence"],
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Northstar",
    title: "Northstar — Know what deserves more",
    description: "Make every ad dollar work harder without outrunning inventory or killing winning creative.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Northstar growth decisions for Shopify brands" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Northstar — Know What Deserves More",
    description: "Scale the right products, protect inventory, and know what to keep, refresh, or test next.",
    images: ["/opengraph-image"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
