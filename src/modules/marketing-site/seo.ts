import type { Metadata } from "next";

export const SITE_NAME = "Metrico";
export const SITE_TAGLINE = "Commerce and advertising intelligence for Shopify brands";
export const DEFAULT_DESCRIPTION =
  "Metrico connects Shopify sales, products and inventory with TikTok Ads reporting, consented storefront analytics, and eligible server-side Purchase event delivery.";

export function getSiteUrl() {
  // Keep the canonical public identity independent of preview or deployment hosts.
  if (process.env.NODE_ENV === "production") return "https://metrico.live";
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return configured ? configured.replace(/\/$/, "") : "http://localhost:3000";
}

export function absoluteUrl(path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${getSiteUrl()}${normalized === "/" ? "" : normalized}`;
}

type PublicMetadataInput = {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
  type?: "website" | "article";
};

export function buildPublicMetadata({
  title,
  description,
  path,
  keywords = [],
  noIndex = false,
  type = "website",
}: PublicMetadataInput): Metadata {
  const canonical = absoluteUrl(path);

  return {
    title,
    description,
    keywords,
    alternates: { canonical },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      type,
      url: canonical,
      siteName: SITE_NAME,
      title,
      description,
      images: [
        {
          url: absoluteUrl("/opengraph-image.png"),
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} — ${SITE_TAGLINE}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [absoluteUrl("/opengraph-image.png")],
    },
  };
}

export function safeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
