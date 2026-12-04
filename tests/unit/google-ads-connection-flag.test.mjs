import { test } from "node:test";
import assert from "node:assert/strict";
import { launchFeatures, marketingFeatures } from "../../src/shared/config/features.ts";
import { isLaunchProviderVisible } from "../../src/modules/analytics/launch-advertising-policy.ts";

// AHM-139 restores the Google Ads (Beta) connection card only. Google Ads must stay out of
// merchant reporting, analytics scopes and the public marketing site until the Ads Analysis
// surfaces ship (AHM-56, AHM-79).
test("Google Ads connection is available while Google Ads reporting stays hidden", () => {
  assert.equal(launchFeatures.googleAdsConnection, true);
  assert.equal(launchFeatures.googleAds, false);
});

test("Google Ads stays out of reporting visibility and the public marketing site", () => {
  assert.equal(marketingFeatures.googleAds, false);
  assert.equal(isLaunchProviderVisible("GOOGLE_ADS", launchFeatures), false);
  assert.equal(isLaunchProviderVisible("GOOGLE", launchFeatures), false);
  assert.equal(isLaunchProviderVisible("TIKTOK", launchFeatures), true);
});
