import { parseShopifyListing } from "../src/shared/config/shopify-listing.mjs";

if (!parseShopifyListing(process.env.NEXT_PUBLIC_SHOPIFY_APP_STORE_URL)) {
  throw new Error("Set NEXT_PUBLIC_SHOPIFY_APP_STORE_URL to Metrico's approved https://apps.shopify.com/<listing> URL before publishing the frontend.");
}
