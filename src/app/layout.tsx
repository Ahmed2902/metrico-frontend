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
    "Shopify-first commerce intelligence for synchronized catalog, inventory, orders, refunds, and demand history, with forecasting and paid-demand recommendations clearly previewed until those layers are live.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Northstar",
    title: "Northstar — Commerce Intelligence for Shopify",
    description: "Build a reliable Shopify operating picture today and see where forecasting and paid-demand intelligence fit next.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Northstar commerce intelligence" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Northstar — Commerce Intelligence for Shopify",
    description: "Shopify-first commerce visibility with clearly labeled forecasting and paid-demand previews.",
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
