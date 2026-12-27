"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Card, DsPageHeader, EmbedPage, Tabs } from "@/shared/design-system";
import { DoFirst } from "@/modules/advisor/DoFirst";
import { AdFundsAlert } from "./AdFunds";
import { PillNav } from "@/modules/business/PillNav";
import { ADS_TABS } from "./AdsHubScreen";
import { DateRangeControl } from "@/shared/filters/DateRangeControl";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { LiveAdsRegions } from "./LiveAdsData";
import { CampaignExplorer, OpenableAdsList } from "./CampaignExplorer";
import { AdPerformanceChart } from "./AdPerformanceChart";
import { LiveCreativesBoard } from "./LiveCreativesBoard";
import { LiveAdManager } from "./LiveAdManager";
import { LiveAdsOverview } from "./LiveAdsOverview";
import { LiveAdsTrend } from "./LiveAdsTrend";
import { LiveCreativeAnalysis } from "./LiveCreativeAnalysis";
import { ProOnly } from "@/modules/billing/components/ProOnly";
import { LiveCreativeReads } from "./LiveCreativeReads";

const TABS = ["overview", "creatives", "regions"] as const;
type TabId = (typeof TABS)[number];

/** The Ads page on the store's real data: overview, campaigns, ads and creatives, regions. Nothing here is preview data. */
export function LiveAdsScreen({ storeId, currency }: { storeId: string; currency: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { timeZone } = useSharedFilters();
  const tab: TabId = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as TabId) : "overview"; /* campaigns and ad groups now sit inside Overview and Creatives */
  const setTab = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === "overview") next.delete("tab"); else next.set("tab", id);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  return (
    <div className="mx-page" data-testid="ads-screen">
      <DsPageHeader title="Ads" actions={<><PillNav base="/app/ads" tabs={ADS_TABS} active={tab} label="Ads sections" /><ScenarioSwitch live /><DateRangeControl /></>} />
      {tab === "overview" ? <><DoFirst storeId={storeId} area="ADS" /><AdFundsAlert storeId={storeId} /></> : null}
      <EmbedPage pin={tab}><Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "overview", label: "Overview", content: <div className="mx-stack"><LiveAdsOverview storeId={storeId} timeZone={timeZone} manager={<LiveAdManager key={storeId} storeId={storeId} currency={currency} />} /><LiveAdsTrend storeId={storeId} timeZone={timeZone} currency={currency} /><section aria-label="All campaigns by day" data-testid="all-campaigns-chart"><Card title="All campaigns by day"><AdPerformanceChart storeId={storeId} scope={{ provider: "ALL" }} title="All campaigns by day" testid="chart-all" /></Card></section><CampaignExplorer storeId={storeId} currency={currency} /></div> },
          { id: "creatives", label: "Creatives", content: <ProOnly what="Ads and creatives"><div className="mx-stack"><LiveCreativesBoard key={storeId} storeId={storeId} currency={currency} /><LiveCreativeReads storeId={storeId} currency={currency} /><LiveCreativeAnalysis storeId={storeId} currency={currency} /><OpenableAdsList storeId={storeId} kind="groups" currency={currency} /><OpenableAdsList storeId={storeId} kind="ads" currency={currency} /></div></ProOnly> },
          { id: "regions", label: "Regions", content: <LiveAdsRegions storeId={storeId} /> },
        ]}
      /></EmbedPage>
    </div>
  );
}
