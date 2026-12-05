import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const document = process.env.NODE_ENV === "production" && request.method === "GET";
  let response: NextResponse;
  const legacyRoutes: Record<string, string> = {
    "/app": "/app/overview",
    "/app/ads/meta": "/app/ads",
    "/app/ads/mappings": "/app/ads?tab=creatives",
    "/app/mappings": "/app/ads?tab=creatives",
    "/app/analytics/overview": "/app/analytics",
    "/app/settings/data-quality/advertising": "/app/settings/data-quality",
    "/app/recommendations": "/app/intelligence",
    "/app/behavior/journeys": "/app/tracking?tab=funnel",
  };
  const legacyTarget = legacyRoutes[request.nextUrl.pathname];
  if (legacyTarget && ["GET", "HEAD"].includes(request.method)) {
    const target = request.nextUrl.clone();
    const [targetPath, targetQuery = ""] = legacyTarget.split("?");
    target.pathname = targetPath!;
    for (const [key, value] of new URLSearchParams(targetQuery)) target.searchParams.set(key, value);
    response = NextResponse.redirect(target, 307);
  } else if (document && request.headers.get("X-Metrico-Document-Source") !== "1") {
    const target = request.nextUrl.clone();
    target.pathname = "/internal/shopify-document";
    target.search = "";
    const headers = new Headers(request.headers);
    headers.set("X-Metrico-Document-Path", encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search));
    response = NextResponse.rewrite(target, { request: { headers } });
  } else response = NextResponse.next();
  const shop = request.nextUrl.searchParams.get("shop")?.toLowerCase();
  const shopSource = shop && /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop) ? ` https://${shop}` : "";
  response.headers.set("Content-Security-Policy", `frame-ancestors https://admin.shopify.com${shopSource};`);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

// Next strips Flight headers before invoking middleware. Exclude RSC in the raw
// matcher so client navigation keeps its component response rather than HTML.
export const config = { matcher: [{ source: "/app/:path*", missing: [{ type: "header", key: "rsc", value: "1" }] }] };
