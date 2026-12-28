export type LaunchProviderFeatures = { googleAds: boolean; tiktok: boolean; meta?: boolean };

export function isLaunchProviderVisible(provider: string, features: LaunchProviderFeatures): boolean {
  provider = provider.toUpperCase();
  return !(features.meta === false && ['META', 'FACEBOOK', 'INSTAGRAM'].includes(provider.toUpperCase()))
    && !((provider === 'GOOGLE_ADS' || provider === 'GOOGLE') && !features.googleAds)
    && !(provider === 'TIKTOK' && !features.tiktok);
}

export function assertLaunchProviderQuery(provider: string | undefined, features: LaunchProviderFeatures) {
  if (provider && !isLaunchProviderVisible(provider, features)) throw unavailableScope(features);
}

function unavailableScope(features: LaunchProviderFeatures) {
  const choices = [features.meta !== false ? 'Meta' : '', features.tiktok ? 'TikTok' : '', features.googleAds ? 'Google Ads' : ''].filter(Boolean).join(' or ');
  return Object.assign(new Error(`Choose ${choices} in the provider selector to view this report. This combined scope includes a channel unavailable in this release.`), { code: "CHANNEL_NOT_OFFERED" });
}
/** The answer holds a channel the store has not connected, so it was withheld. */
export const isChannelNotOffered = (e: unknown) => (e as { code?: string } | null)?.code === "CHANNEL_NOT_OFFERED";

// A hidden row may already have affected totals, ranks, pagination or product decisions.
// Withhold that response rather than stripping rows and retaining contaminated aggregates.
function containsWithheldProvider(value: unknown, features: LaunchProviderFeatures): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(item => containsWithheldProvider(item, features));
  const record = value as Record<string, unknown>;
  if (typeof record.provider === 'string' && !isLaunchProviderVisible(record.provider, features)) return true;
  return Object.entries(record).some(([key, item]) =>
    key !== 'dataQuality' && containsWithheldProvider(item, features));
}

export function launchAdvertisingResponse<T>(value: T, features: LaunchProviderFeatures): T {
  if (containsWithheldProvider(value, features)) throw unavailableScope(features);
  if (!value || typeof value !== 'object') return value;
  const record = value as T & { dataQuality?: { items?: Array<{ provider?: string }> } };
  if (!record.dataQuality?.items) return value;
  return {
    ...record,
    dataQuality: {
      ...record.dataQuality,
      items: record.dataQuality.items.filter(item => !item.provider || isLaunchProviderVisible(item.provider, features)),
    },
  };
}

export async function readLaunchScopedReport<T>(
  readScope: () => Promise<{ accounts: Array<{ provider: string }> }>,
  readReport: () => Promise<T>,
  features: LaunchProviderFeatures,
): Promise<T> {
  // Product/store recommendations do not all contain provider tags. Verify the
  // complete selected account scope before reading derived or paginated reports.
  const scope = await readScope();
  if (!Array.isArray(scope.accounts)) throw new Error('The advertising account scope could not be verified. Refresh this report.');
  launchAdvertisingResponse(scope, features);
  return launchAdvertisingResponse(await readReport(), features);
}
