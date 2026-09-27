import type { Metadata } from "next";
import "./globals.css";
import "@/modules/landing/landing.css";
import "@/modules/landing/production.css";
import "@/modules/landing/visual-polish.css";
import "@/modules/landing/visual-polish-mobile.css";
import "@/modules/auth/auth-reference-premium.css";
import "@/modules/auth/auth-reference-premium-tokens.css";
import { SessionProvider } from "@/modules/session/SessionProvider";

function absoluteSiteUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured;

  // Vercel exposes the stable production domain even inside Preview builds.
  // Falling back to it keeps canonical/Open Graph URLs out of localhost when
  // a preview environment has not explicitly configured NEXT_PUBLIC_SITE_URL.
  const vercelProductionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProductionHost) return `https://${vercelProductionHost}`;

  const vercelDeploymentHost = process.env.VERCEL_URL?.trim();
  if (vercelDeploymentHost) return `https://${vercelDeploymentHost}`;

  return "http://localhost:3000";
}

const siteUrl = absoluteSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Stride — Historical Commerce & Advertising Intelligence",
    template: "%s · Stride",
  },
  description:
    "Historical decision intelligence for Shopify brands: Shopify business truth, Meta paid-media evidence, explainable recommendations, Product × Ads analysis, and optional trusted inventory intelligence.",
  alternates: { canonical: "/" },
  keywords: [
    "Shopify analytics",
    "commerce intelligence",
    "Meta Ads analytics",
    "campaign intelligence",
    "creative analytics",
    "product ad mapping",
    "inventory intelligence",
    "explainable recommendations",
  ],
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Stride",
    title: "Stride — Know what deserves more",
    description: "Understand what changed across Shopify and Meta, why it matters, and what deserves investigation next.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Stride commerce and advertising decision intelligence" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Stride — Know What Deserves More",
    description: "Shopify business truth and Meta paid-media evidence turned into explainable historical decisions.",
    images: ["/opengraph-image"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
