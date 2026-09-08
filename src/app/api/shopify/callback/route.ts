import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/shared/lib/api-url";

export function GET(request: NextRequest) {
  const backendCallback = new URL("/v1/integrations/shopify/callback", API_BASE_URL);

  // Preserve Shopify's callback parameters exactly so the backend remains the
  // only place that verifies HMAC/state and exchanges the authorization code.
  backendCallback.search = request.nextUrl.search;

  return NextResponse.redirect(backendCallback, 307);
}
