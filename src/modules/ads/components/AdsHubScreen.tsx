"use client";

import { MoneyScreenGate } from "@/shared/components/MoneyGate";
import { NoStore } from "@/shared/components/NoStore";
import { useSession } from "@/modules/session/SessionProvider";
import { LiveAdsScreen } from "./LiveAdsScreen";
import type { Channel } from "@/modules/demo-data/types";

/** Google Ads is always shown as "Google Ads". */
export const CHANNEL_LABEL: Record<Channel, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads" };
export const ADS_TABS = [{ id: "overview", label: "Overview" }, { id: "creatives", label: "Creatives" }, { id: "regions", label: "Regions" }] as const;

export function AdsHubScreen() {
  const { store } = useSession();
  return (
    <MoneyScreenGate title="Ads" description="Ad spend, what it earned and where it goes." what="Ad spend, revenue from ads, return on ad spend, cost per order and the campaigns, ad groups and ads behind them.">
      {store ? <LiveAdsScreen key={store.id} storeId={store.id} currency={store.currencyCode} /> : <NoStore title="Ads" testId="ads-screen" />}
    </MoneyScreenGate>
  );
}
