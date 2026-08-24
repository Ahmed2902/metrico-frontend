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
    default: "Northstar — Know Where Your Next Ad Dollar Should Go",
    template: "%s · Northstar",
  },
  description:
    "Connect Shopify with paid acquisition data to see which products can safely scale, where budget should move, and which creatives deserve to keep running.",
  alternates: { canonical: "/" },
  keywords: ["Shopify analytics", "Meta Ads intelligence", "TikTok Ads", "inventory forecasting", "campaign intelligence", "creative analytics", "commerce intelligence"],
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Northstar",
    title: "Northstar — Know where your next ad dollar should go",
    description: "Scale the right products, protect inventory, and know when a campaign or creative should change.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Northstar commerce intelligence for paid growth" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Northstar — Know Where Your Next Ad Dollar Should Go",
    description: "Scale the right products, protect inventory, and know when a campaign or creative should change.",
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
