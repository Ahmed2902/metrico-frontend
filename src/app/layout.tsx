import type { Metadata } from "next";
import "./globals.css";
import "@/modules/landing/landing.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Northstar — Commerce Intelligence for Shopify",
    template: "%s · Northstar",
  },
  description:
    "Shopify-first commerce intelligence for inventory forecasting today, with paid-demand recommendations clearly previewed until Meta sync is live.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Northstar",
    title: "Northstar — Commerce Intelligence for Shopify",
    description: "Know inventory risk earlier and make clearer growth decisions from the commerce data you already operate on.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Northstar commerce intelligence" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Northstar — Commerce Intelligence for Shopify",
    description: "Shopify-first forecasting and inventory-aware growth intelligence.",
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
