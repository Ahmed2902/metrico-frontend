"use client";

import { useSearchParams } from "next/navigation";
import { DsPageHeader, EmbedPage, EmptyState } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { MoneyScreen } from "@/modules/money/components/MoneyScreen";
import { DemoTabs } from "@/modules/settings/components/SettingsHub";
import { LiveEntries } from "@/modules/settings/components/LiveCostsTab";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource, useDemoScenario } from "@/modules/demo-data/scenario";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { RestrictedState } from "@/shared/design-system";
import { DateRangeControl } from "@/shared/filters/DateRangeControl";
import { CashForecast } from "./components/CashForecast";
import { PillNav } from "./PillNav";

export const FINANCE_TABS = [
  { id: "entries", label: "Entries" },
  { id: "cash", label: "Cash forecast" },
  { id: "costs", label: "Costs" },
  { id: "economics", label: "Business economics" },
] as const;
type Tab = (typeof FINANCE_TABS)[number]["id"];

function Entries() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  return (
    <div className="mx-stack">
      <EmbedPage pin="inout"><MoneyScreen /></EmbedPage>
      {source === "live" && store?.id ? <LiveEntries key={store.id} storeId={store.id} role={store.role} currency={store.currencyCode ?? "EGP"} timeZone={store.ianaTimezone ?? "UTC"} /> : null}
    </div>
  );
}

function Economics() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  return (
    <div className="mx-stack">
      <EmbedPage pin="performance"><MoneyScreen /></EmbedPage>
    </div>
  );
}

function Cash() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const [scenario] = useDemoScenario(store?.id);
  const demo = source !== "live";
  return store?.id ? <CashForecast key={`${store.id}-${demo ? scenario : "live"}`} storeId={store.id} demo={demo} role={store.role} timeZone={store.ianaTimezone ?? "UTC"} /> : null;
}

/* Finance: one sidebar item, four tabs. Cash forecast looks forward from today, so it has no date control. Entries and Business economics are the Money screen's two views; Costs is the Settings costs editor; Cost per product and Calculators are the live cost list and what-if tools. Money is hidden from roles that may not see it. */
export function FinanceScreen() {
  const raw = useSearchParams().get("tab");
  const tab: Tab = (FINANCE_TABS as readonly { id: string }[]).some((t) => t.id === raw) ? (raw as Tab) : "entries";
  const canMoney = useCanViewMoney();
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const title = { entries: "Entries", cash: "Cash forecast", costs: "Costs", economics: "Business economics" }[tab];
  return (
    <div className="mx-page" data-testid="finance-screen" data-tab={tab}>
      <PillNav base="/app/finance" tabs={FINANCE_TABS} active={tab} label="Finance sections" />
      <DsPageHeader title={title} preview={source !== "live"} actions={<><ScenarioSwitch live />{tab === "cash" ? null : <DateRangeControl />}</>} />
      <div data-testid={`finance-${tab}`}>
        {!canMoney ? <RestrictedState title="Finance" what="Money in and out, costs and break-even figures." /> : (
          <>
            {tab === "entries" ? <Entries /> : null}
            {tab === "cash" ? <Cash /> : null}
            {tab === "costs" ? <EmbedPage pin={null}><DemoTabs tab="costs" /></EmbedPage> : null}
            {tab === "economics" ? <Economics /> : null}
          </>
        )}
      </div>
    </div>
  );
}
