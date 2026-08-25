import type { Metadata } from "next";
import "./globals.css";
import "@/modules/landing/landing.css";
import "@/modules/landing/production.css";
import "@/modules/landing/visual-polish.css";
import "@/modules/landing/visual-polish-mobile.css";
import { SessionProvider } from "@/modules/session/SessionProvider";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Stride AI — Know What Deserves More",
    template: "%s · Stride",
  },
  description:
    "AI commerce intelligence that reads Shopify, Meta Ads, TikTok Ads, inventory, campaigns, and creatives together to show what to scale, protect, refresh, or test next.",
  alternates: { canonical: "/" },
  keywords: ["Shopify AI", "commerce intelligence", "Meta Ads intelligence", "TikTok Ads intelligence", "inventory forecasting", "campaign intelligence", "creative analytics", "AI recommendations"],
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Stride",
    title: "Stride AI — Know what deserves more",
    description: "Let AI do the analysis across your store, inventory, campaigns, and creatives — then review the next move.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Stride AI commerce intelligence for Shopify brands" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Stride AI — Know What Deserves More",
    description: "AI that understands your store and paid growth together and shows what should change next.",
    images: ["/opengraph-image"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
