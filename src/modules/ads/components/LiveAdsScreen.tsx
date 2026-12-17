"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Card, DsPageHeader, Tabs } from "@/shared/design-system";
import { DateRangeControl } from "@/shared/filters/DateRangeControl";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { LiveAdsRegions } from "./LiveAdsData";
import { CampaignExplorer, OpenableAdsList } from "./CampaignExplorer";
import { AdPerformanceChart } from "./AdPerformanceChart";
import { LiveAdManager } from "./LiveAdManager";
import { LiveAdsOverview } from "./LiveAdsOverview";
import { LiveTopCreatives } from "./LiveTopCreatives";
import { LiveAdsTrend } from "./LiveAdsTrend";
import { LiveCreativeAnalysis } from "./LiveCreativeAnalysis";
import { ProOnly } from "@/modules/billing/components/ProOnly";
import { LiveCreativeReads } from "./LiveCreativeReads";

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
      <DsPageHeader title="Ads" description="Meta, TikTok and Google Ads in one place. Platform-reported numbers are never mixed with Shopify revenue." actions={<><ScenarioSwitch live /><DateRangeControl /></>} />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "overview", label: "Overview", content: <div className="mx-stack"><LiveAdManager key={storeId} storeId={storeId} currency={currency} /><LiveAdsOverview storeId={storeId} timeZone={timeZone} /><LiveAdsTrend storeId={storeId} timeZone={timeZone} currency={currency} /></div> },
          { id: "campaigns", label: "Campaigns", content: <div className="mx-stack"><section aria-label="All campaigns by day" data-testid="all-campaigns-chart"><Card title="All campaigns by day"><AdPerformanceChart storeId={storeId} scope={{ provider: "ALL" }} title="All campaigns by day" testid="chart-all" /></Card></section><CampaignExplorer storeId={storeId} currency={currency} /></div> },
          { id: "groups", label: "Ad groups", content: <OpenableAdsList storeId={storeId} kind="groups" currency={currency} /> },
          { id: "creatives", label: "Ads and creatives", content: <ProOnly what="Ads and creatives"><div className="mx-stack"><LiveTopCreatives storeId={storeId} currency={currency} timeZone={timeZone} /><LiveCreativeReads storeId={storeId} currency={currency} /><LiveCreativeAnalysis storeId={storeId} currency={currency} /><OpenableAdsList storeId={storeId} kind="ads" currency={currency} /></div></ProOnly> },
          { id: "regions", label: "Regions", content: <LiveAdsRegions storeId={storeId} /> },
        ]}
      />
    </div>
  );
}
