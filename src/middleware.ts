import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const shop = request.nextUrl.searchParams.get("shop")?.toLowerCase();
  const shopSource = shop && /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop) ? ` https://${shop}` : "";
  response.headers.set("Content-Security-Policy", `frame-ancestors https://admin.shopify.com${shopSource};`);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export const config = { matcher: ["/app/:path*", "/mcp/authorize/:path*"] };
