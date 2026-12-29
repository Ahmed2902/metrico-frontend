"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { DsPageHeader, EmptyState, LoadingState, Tabs } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useDataSource, useDemoScenario } from "@/modules/demo-data/scenario";
import { can } from "@/modules/team/roles";
import { useSession } from "@/modules/session/SessionProvider";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { LiveDataQuality } from "./LiveDataQuality";
import { LiveReportLibrary } from "./LiveReportLibrary";
import { LiveReportSchedules } from "./LiveReportSchedules";

const TABS = ["library", "views", "scheduled", "quality"] as const;

/* Reports: the same screens for the real store and for the server's demo store. In the demo everything can be read and nothing changed. */
export function ReportsHubScreen() {
  const router = useRouter(), pathname = usePathname(), params = useSearchParams();
  const { store } = useSession();
  const [dataSource] = useDataSource(store?.id), [scenario] = useDemoScenario(store?.id);
  const { timeZone } = useSharedFilters();
  const tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as (typeof TABS)[number]) : "library";
  const demo = dataSource !== "live", key = `${store?.id}:${demo ? scenario : "live"}`;

  const setTab = (id: string) => {
    const next = new URLSearchParams(params.toString());
    // An open report belongs to the library.
    next.delete("reportId");
    if (id === "library") next.delete("tab"); else next.set("tab", id);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  return (
    <div className="mx-page" data-testid="reports-screen">
      <DsPageHeader title="Reports" description="Saved reports, saved views, scheduled emails and the data gaps that affect them." preview={demo} actions={<ScenarioSwitch live />} />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "library", label: "Library", content: store?.id ? <LiveReportLibrary key={key} demo={demo} storeId={store.id} canCreate={can(store.role, "createReports")} canShare={can(store.role, "shareReports")} timeZone={timeZone} /> : <LoadingState /> },
          {
            id: "views", label: "Saved views",
            // Views are saved from each screen's own menu, so there is no list here.
            content: (
              <div className="mx-stack" data-testid="reports-views-live">
                <EmptyState title="Your saved views are on each screen" description="Use the Saved views button at the top of Money, Ads, Products, Orders, Customers, Tracking or Reports to save the filters you have set, and to open or share a view. A saved view keeps the filters, never the numbers, so it always shows today's data." />
              </div>
            ),
          },
          { id: "scheduled", label: "Scheduled", content: store?.id ? <LiveReportSchedules key={key} demo={demo} storeId={store.id} canManage={can(store.role, "shareReports")} timeZone={timeZone} /> : <LoadingState /> },
          { id: "quality", label: "Data quality", content: store?.id ? <LiveDataQuality key={key} storeId={store.id} /> : <LoadingState /> },
        ]}
      />
    </div>
  );
}
