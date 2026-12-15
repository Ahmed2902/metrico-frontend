import { parseShopifyListing } from "./shopify-listing.mjs";

/** Metrico's Shopify App Store listing. Every install button goes here. A deployment can point somewhere else with NEXT_PUBLIC_SHOPIFY_APP_STORE_URL (it must pass the same listing check). */
export const DEFAULT_SHOPIFY_LISTING_URL = "https://apps.shopify.com/metrico";
export const SHOPIFY_LISTING_URL = parseShopifyListing(process.env.NEXT_PUBLIC_SHOPIFY_APP_STORE_URL) ?? DEFAULT_SHOPIFY_LISTING_URL;
export const SHOPIFY_INSTALL_URL = SHOPIFY_LISTING_URL;
