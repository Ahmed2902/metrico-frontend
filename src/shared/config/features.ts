const tiktokFlag = process.env.NEXT_PUBLIC_ENABLE_TIKTOK?.trim().toLowerCase();

export const launchFeatures = {
  // TikTok is a first-class paid-media provider. Keep an explicit false escape hatch for
  // environments that need to disable the provider while preserving production-safe defaults.
  tiktok: tiktokFlag !== "false",
} as const;
