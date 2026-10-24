// Review build: only TikTok advertising is mounted. Environment variables cannot
// expose another advertising provider in this release.
export const launchFeatures = { meta: false, tiktok: true, googleAds: false } as const;
// Review build: keep other channels out of merchant reporting and selectors.
// Re-enable their flags after their onboarding and review are ready.
export const marketingFeatures = launchFeatures;
