/* What each plan includes, in words. Prices are never written here: they come from the plans the server sends (GET /billing). */
export const PLAN_FEATURES = {
  ESSENTIALS: [
    "Money statement, stock and restock, costs and tracking fixes", "Ad spend, ROAS and decisions for every connected channel, at campaign level",
    "Storefront sessions and funnels, visitor journeys and advanced attribution", "Server-side conversions to every configured channel",
    "Read-only AI assistant access", "Top recommendations (10)", "3 team seats",
  ],
  PRO: [
    "Everything in Essentials", "Ad-level reads: ads, creatives, ad exposure and Product × Ads",
    "Cross-channel findings", "Top recommendations (50)", "10 team seats",
  ],
} as const;
