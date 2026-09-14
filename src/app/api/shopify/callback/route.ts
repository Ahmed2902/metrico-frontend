import { NextRequest, NextResponse } from "next/server";
import { apiBaseUrl } from "@/shared/lib/api-url";

export function GET(request: NextRequest) {
  // Resolve and validate the backend origin when the callback is actually requested rather than
  // during `next build` module evaluation. A missing/malformed production configuration still
  // fails loudly at runtime; it no longer prevents unrelated pages from being built or previewed.
  const backendCallback = new URL("/v1/integrations/shopify/callback", apiBaseUrl());

  // Preserve Shopify's callback parameters exactly so the backend remains the
  // only place that verifies HMAC/state and exchanges the authorization code.
  backendCallback.search = request.nextUrl.search;

  return NextResponse.redirect(backendCallback, 307);
}
