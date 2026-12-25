"use client";

import { useSearchParams } from "next/navigation";
import { DsPageHeader, EmbedPage, EmptyState } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { MoneyScreen } from "@/modules/money/components/MoneyScreen";
import { DemoTabs } from "@/modules/settings/components/SettingsHub";
import { LiveEntries } from "@/modules/settings/components/LiveCostsTab";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { CASH_FORECAST_FLAG } from "@/modules/shell/route-map";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource, useDemoScenario } from "@/modules/demo-data/scenario";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { RestrictedState } from "@/shared/design-system";
import { DateRangeControl } from "@/shared/filters/DateRangeControl";
import { ExpensesScreen } from "@/modules/expenses/components/ExpensesScreen";
import { ReturnsToCheck } from "@/modules/returns/ReturnsToCheck";
import { CashForecast } from "./components/CashForecast";
import { PillNav } from "./PillNav";

export const FINANCE_TABS = [
  { id: "money", label: "Money in and out" },
  { id: "entries", label: "Expenses" },
  { id: "returns", label: "Returns" },
  { id: "cash", label: "Cash forecast" },
  { id: "costs", label: "Costs" },
  { id: "economics", label: "Business economics" },
] as const;
type Tab = (typeof FINANCE_TABS)[number]["id"];

function Expenses() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const [scenario] = useDemoScenario(store?.id);
  if (!store?.id) return null;
  const demo = source !== "live";
  const older = demo ? <EmptyState title="Example expenses are not ready yet" description="Switch to your real data to see and add your own costs." />
    : <LiveEntries storeId={store.id} role={store.role} currency={store.currencyCode ?? "EGP"} timeZone={store.ianaTimezone ?? "UTC"} />;
  return <ExpensesScreen key={`${store.id}-${demo ? scenario : "live"}`} storeId={store.id} demo={demo} role={store.role} older={older} />;
}

function Returns() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  if (!store?.id) return null;
  if (source !== "live") return <EmptyState title="Example returns are not here yet" description="Switch to your real data to see the returned orders that need an answer." />;
  return <ReturnsToCheck key={store.id} storeId={store.id} role={store.role} />;
}

function Economics() {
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

/* Finance: one sidebar item, up to six tabs. Cash forecast shows only when the store has it. It looks forward from today and Expenses has its own month, so they have no date control. Returns lists every open one. Money in and out and Business economics are the Money screen's two views; Costs is the Settings costs editor; Cost per product and Calculators are the live cost list and what-if tools. Money is hidden from roles that may not see it. */
export function FinanceScreen() {
  const raw = useSearchParams().get("tab");
  const cashOn = useStoreFlag(CASH_FORECAST_FLAG);
  // An old link to a tab that is not there opens the first one.
  const tabs = FINANCE_TABS.filter((t) => t.id !== "cash" || cashOn);
  const tab: Tab = (tabs as readonly { id: string }[]).some((t) => t.id === raw) ? (raw as Tab) : "money";
  const canMoney = useCanViewMoney();
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const title = { money: "Money in and out", entries: "Expenses", returns: "Returns to check", cash: "Cash forecast", costs: "Costs", economics: "Business economics" }[tab];
  return (
    <div className="mx-page" data-testid="finance-screen" data-tab={tab}>
      <PillNav base="/app/finance" tabs={tabs} active={tab} label="Finance sections" />
      <DsPageHeader title={title} preview={source !== "live"} actions={<><ScenarioSwitch live />{tab === "cash" || tab === "entries" || tab === "returns" ? null : <DateRangeControl />}</>} />
      <div data-testid={`finance-${tab}`}>
        {!canMoney ? <RestrictedState title="Finance" what="Money in and out, costs and break-even figures." /> : (
          <>
            {tab === "money" ? <div className="mx-stack"><EmbedPage pin="inout"><MoneyScreen /></EmbedPage></div> : null}
            {tab === "entries" ? <Expenses /> : null}
            {tab === "returns" ? <Returns /> : null}
            {tab === "cash" ? <Cash /> : null}
            {tab === "costs" ? <EmbedPage pin={null}><DemoTabs tab="costs" /></EmbedPage> : null}
            {tab === "economics" ? <Economics /> : null}
          </>
        )}
      </div>
    </div>
  );
}
