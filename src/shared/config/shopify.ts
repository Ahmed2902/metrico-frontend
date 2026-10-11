import { parseShopifyListing } from "./shopify-listing.mjs";

export const SHOPIFY_LISTING_URL = parseShopifyListing(process.env.NEXT_PUBLIC_SHOPIFY_APP_STORE_URL);
export const SHOPIFY_INSTALL_URL = SHOPIFY_LISTING_URL ?? "/install";
