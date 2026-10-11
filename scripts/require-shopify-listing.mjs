import { parseShopifyListing } from "../src/shared/config/shopify-listing.mjs";

// An unpublished Shopify public app does not have an App Store listing URL.
// Publish its public site and merchant app using the existing /install information
// route, then point install links at Shopify once its real listing is available.
const configured = process.env.NEXT_PUBLIC_SHOPIFY_APP_STORE_URL?.trim() ?? "";
if (!configured) {
  console.log("Shopify listing not yet available; publishing with the /install fallback.");
} else if (!parseShopifyListing(configured)) {
  throw new Error("NEXT_PUBLIC_SHOPIFY_APP_STORE_URL must be a specific approved https://apps.shopify.com/<listing> URL when configured.");
}
