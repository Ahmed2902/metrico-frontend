// Review build: only TikTok advertising is mounted. Environment variables cannot
// expose another advertising provider in this release.
export const launchFeatures = { tiktok: true, googleAds: false } as const;
// Reporting is multi-channel; connection onboarding keeps its separate launch policy.
export const marketingFeatures = { tiktok: true, googleAds: true } as const;
