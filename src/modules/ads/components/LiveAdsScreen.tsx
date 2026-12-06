"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { DsPageHeader, Tabs } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { LiveAdsList, LiveAdsRegions } from "./LiveAdsData";
import { LiveAdsOverview } from "./LiveAdsOverview";
import { LiveTopCreatives } from "./LiveTopCreatives";
import { LiveAdsTrend } from "./LiveAdsTrend";
import { LiveCreativeAnalysis } from "./LiveCreativeAnalysis";

const TABS = ["overview", "campaigns", "groups", "creatives", "regions"] as const;
type TabId = (typeof TABS)[number];

/** The Ads page on the store's real data: overview, campaigns, ads and creatives, regions. Nothing here is preview data. */
export function LiveAdsScreen({ storeId, currency }: { storeId: string; currency: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { timeZone } = useSharedFilters();
  const tab: TabId = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as TabId) : "overview";
  const setTab = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === "overview") next.delete("tab"); else next.set("tab", id);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  return (
    <div className="mx-page" data-testid="ads-screen">
      <DsPageHeader title="Ads" description="Meta, TikTok and Google Ads (Beta) in one place. Platform-reported numbers are never mixed with Shopify revenue." actions={<ScenarioSwitch live />} />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "overview", label: "Overview", content: <div className="mx-stack"><LiveAdsOverview storeId={storeId} timeZone={timeZone} /><LiveAdsTrend storeId={storeId} timeZone={timeZone} currency={currency} /></div> },
          { id: "campaigns", label: "Campaigns", content: <LiveAdsList storeId={storeId} kind="campaigns" currency={currency} /> },
          { id: "groups", label: "Ad groups", content: <LiveAdsList storeId={storeId} kind="groups" currency={currency} /> },
          { id: "creatives", label: "Ads and creatives", content: <div className="mx-stack"><LiveTopCreatives storeId={storeId} currency={currency} timeZone={timeZone} /><LiveCreativeAnalysis storeId={storeId} currency={currency} /><LiveAdsList storeId={storeId} kind="ads" currency={currency} /></div> },
          { id: "regions", label: "Regions", content: <LiveAdsRegions storeId={storeId} /> },
        ]}
      />
    </div>
  );
}
