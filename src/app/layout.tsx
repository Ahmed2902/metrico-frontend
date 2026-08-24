import type { Metadata } from "next";
import "./globals.css";
import "@/modules/landing/landing.css";
import "@/modules/landing/production.css";
import "@/modules/landing/visual-polish.css";
import "@/modules/landing/visual-polish-mobile.css";
import "@/modules/landing/outcome-polish.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Northstar — Commerce Intelligence for Paid Growth",
    template: "%s · Northstar",
  },
  description:
    "Connect Shopify with Meta and TikTok paid-acquisition context to understand products, inventory, campaigns, ads, creatives, forecasts, and where the next unit of ad budget should go.",
  alternates: { canonical: "/" },
  keywords: ["Shopify analytics", "Meta Ads intelligence", "TikTok Ads", "inventory forecasting", "campaign intelligence", "creative analytics", "commerce intelligence"],
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Northstar",
    title: "Northstar — Know where your next ad dollar should go",
    description: "Understand store operations, campaigns, creatives, and inventory together so paid growth does not outrun the business behind it.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Northstar commerce intelligence for paid growth" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Northstar — Commerce Intelligence for Paid Growth",
    description: "Shopify operating truth plus paid-acquisition context, campaign intelligence, creative intelligence, forecasting, and explainable investment decisions.",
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
