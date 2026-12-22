import { api } from "@/shared/lib/api";
import type { Metric } from "@/shared/design-system/kit";
import type { AdsBoard, AdsBoardView, AdsPlatformKey } from "@/modules/demo-data/types";

/* The top block of the Ads page on real data (backend GET /ads/board): one view per platform tab, every figure already worked out by the server in the shared metric shape.
   A figure a platform does not report is Unknown, never 0. Rates are percentages. */
type ServerView = Omit<AdsBoardView, "drivers" | "drill"> & { spend: Metric; drill: Omit<AdsBoardView["drill"], "adsAboveFatigue"> & { fatiguedAds: Metric } };
export type AdsBoardResponse = {
  state: "OK" | "BLOCKED" | "NO_AD_ACCOUNT"; currency: string; courierConnected: boolean | null;
  range: { from: string; to: string; timezone: string }; comparison: { from: string; to: string };
  platforms: Exclude<AdsPlatformKey, "all">[]; views: Partial<Record<AdsPlatformKey, ServerView>> | null;
};
export type LiveBoard = { platforms: AdsBoardResponse["platforms"]; views: Partial<AdsBoard> & Pick<AdsBoard, "all">; /** Known daily spend, for the tiles. A day with no data is left out, not drawn as 0. */ spendByDay: Partial<Record<AdsPlatformKey, number[]>> };

/** Null when there is nothing to draw: no account, a blocked plan, or an answer without views. */
export function liveBoardOf(res: AdsBoardResponse | null | undefined): LiveBoard | null {
  const views = res?.state === "OK" ? res.views : null;
  if (!views?.all) return null;
  const shown: Partial<AdsBoard> = {};
  const spendByDay: LiveBoard["spendByDay"] = {};
  for (const [key, view] of Object.entries(views) as [AdsPlatformKey, ServerView][]) {
    const { spend, drill: { fatiguedAds, ...drill }, ...rest } = view;
    shown[key] = { ...rest, drivers: null, drill: { ...drill, adsAboveFatigue: fatiguedAds } };
    spendByDay[key] = (spend.series?.current ?? []).flatMap((p) => (p.value === null ? [] : [p.value]));
  }
  return { platforms: res!.platforms ?? [], views: { ...shown, all: shown.all! }, spendByDay };
}

export const getAdsBoard = (storeId: string, q: { from: string; to: string }) => api<AdsBoardResponse>(`/v1/stores/${storeId}/ads/board?from=${q.from}&to=${q.to}`);
