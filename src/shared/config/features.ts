export const launchFeatures = {
  // TikTok is now a first-class paid-media connection. Environments may explicitly opt out
  // while backend credentials are unavailable, but the merchant workspace no longer hides it by default.
  tiktok: process.env.NEXT_PUBLIC_ENABLE_TIKTOK !== "false",
} as const;
