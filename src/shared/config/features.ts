export const launchFeatures = {
  makeMeta: true,
  // Disable and rebuild after review: removes navigation and returns 404 for the review page.
  reviewTesting: process.env.NEXT_PUBLIC_ENABLE_REVIEW_TESTING !== "false",
  // TikTok is now a first-class paid-media connection. Environments may explicitly opt out
  // while backend credentials are unavailable, but the merchant workspace no longer hides it by default.
  tiktok: process.env.NEXT_PUBLIC_ENABLE_TIKTOK !== "false",
  // Google is withheld from the App Store launch until its OAuth, reporting and
  // Data Manager purchase flow have been independently validated.
  googleAds: process.env.NEXT_PUBLIC_ENABLE_GOOGLE_ADS === "true",
} as const;
