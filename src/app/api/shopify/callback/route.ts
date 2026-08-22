import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export function GET(request: NextRequest) {
  const backendCallback = new URL("/v1/integrations/shopify/callback", API_URL);

  // Preserve Shopify's callback parameters exactly (code, hmac, host, shop,
  // state, timestamp, etc.) so the backend remains the only place that
  // verifies the callback and exchanges the authorization code.
  backendCallback.search = request.nextUrl.search;

  return NextResponse.redirect(backendCallback, 307);
}
