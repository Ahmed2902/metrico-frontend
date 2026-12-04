// Review build: only TikTok advertising is mounted. Environment variables cannot
// expose another advertising provider in this release.
//
// `googleAds` gates Google Ads in merchant reporting, analytics scopes and the public
// marketing site. It stays off until the Ads Analysis surfaces ship (AHM-56, AHM-79).
// `googleAdsConnection` only restores the "Google Ads (Beta)" connection card on the
// Integrations screen (AHM-139). It never exposes Google data in reports.
export const launchFeatures = {
  meta: false,
  tiktok: true,
  googleAds: false,
  googleAdsConnection: true,
} as const;
// Review build: keep other channels out of merchant reporting and selectors.
// Re-enable their flags after their onboarding and review are ready.
export const marketingFeatures = launchFeatures;
