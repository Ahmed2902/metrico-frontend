import type { Metadata } from "next";
import "./globals.css";
import "@/modules/landing/landing.css";
import "@/modules/landing/growth.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Northstar — Inventory + Ad Intelligence for Shopify",
    template: "%s · Northstar",
  },
  description:
    "Connect Shopify operating truth with Meta and TikTok paid-demand signals to understand products, campaigns, creatives, inventory risk, and where the next unit of ad budget should go.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Northstar",
    title: "Northstar — Inventory + Ad Intelligence for Shopify",
    description: "Understand inventory, campaigns, and creatives together so paid growth does not outrun supply.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Northstar commerce intelligence" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Northstar — Inventory + Ad Intelligence for Shopify",
    description: "Shopify operating truth plus Meta and TikTok paid-demand intelligence, campaign context, creative performance, and inventory-aware decisions.",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
