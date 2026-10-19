import { NextRequest, NextResponse } from "next/server";
import { launchFeatures } from "@/shared/config/features";

export const dynamic = "force-dynamic";
const bridgeUrl = "https://cdn.shopify.com/shopifycloud/app-bridge.js";

// App Router streams framework script tags before layout script children. Deliver the same
// document through a fixed-origin HTML boundary so App Bridge precedes every other script.
// RSC requests and static assets continue through Next normally.
export async function GET(request: NextRequest) {
  const key = process.env.NEXT_PUBLIC_SHOPIFY_API_KEY;
  const configuredOrigin =
    process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (!key || !configuredOrigin) return unavailable();
  try {
    const encodedPath = request.headers.get("X-Metrico-Document-Path");
    const path = encodedPath
      ? decodeURIComponent(encodedPath)
      : request.nextUrl.searchParams.get("path");
    if (!path) return unavailable();
    const origin = new URL(configuredOrigin).origin;
    const source = new URL(path, origin);
    if (source.origin !== origin || !/^\/app(?:\/|$)/.test(source.pathname))
      return unavailable();
    // Keep unsupported routes retired without blocking the Make-backed Meta workspace.
    const makeMetaRoute =
      launchFeatures.makeMeta &&
      (/^\/app\/ads(?:\/(?:meta|campaigns(?:\/[^/]+)?|ad-sets(?:\/[^/]+)?|groups|ads(?:\/[^/]+)?))?\/?$/.test(
        source.pathname,
      ) ||
        source.pathname === "/app/testing");
    if (
      !makeMetaRoute &&
      /^\/app\/(?:ads(?:\/|$)|mappings(?:\/|$)|testing(?:\/|$)|intelligence\/(?:product-ads|scenarios)(?:\/|$))/.test(
        source.pathname,
      )
    )
      return new NextResponse("This route has been retired.", { status: 404 });
    const result = await fetch(source, {
      headers: { "X-Metrico-Document-Source": "1", Accept: "text/html" },
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });
    if (result.status >= 300 && result.status < 400) {
      const location = result.headers.get("location");
      if (!location) return unavailable();
      const target = new URL(location, source);
      if (target.origin !== origin) return unavailable();
      return NextResponse.redirect(target, result.status);
    }
    if (!result.headers.get("content-type")?.includes("text/html"))
      return unavailable();
    const html = await result.text();
    if (html.length > 5_000_000 || !/<head(?:\s[^>]*)?>/i.test(html))
      return unavailable();
    const escapedKey = key.replace(
      /[&<>"']/g,
      (value) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[value]!,
    );
    const document = html.replace(
      /<head(?:\s[^>]*)?>/i,
      (head) =>
        `${head}<meta name="shopify-api-key" content="${escapedKey}"><script src="${bridgeUrl}"></script>`,
    );
    // A loading boundary can start a 200 stream before the disabled page throws notFound.
    // This document is already buffered; preserve the known disabled-route 404 policy.
    const status =
      result.status === 200 &&
      !launchFeatures.tiktok &&
      source.pathname === "/app/ads/tiktok"
        ? 404
        : result.status;
    return new NextResponse(document, {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store, max-age=0",
        "Content-Security-Policy":
          result.headers.get("content-security-policy") ??
          "frame-ancestors https://admin.shopify.com;",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "X-Robots-Tag": "noindex, nofollow",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return unavailable();
  }
}

function unavailable() {
  return new NextResponse(
    "Metrico's Shopify document could not be loaded. Please reopen the app or contact support.",
    {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
}
