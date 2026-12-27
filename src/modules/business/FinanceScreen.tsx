"use client";

import { useSearchParams } from "next/navigation";
import { DsPageHeader, EmbedPage, EmptyState } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { MoneyScreen } from "@/modules/money/components/MoneyScreen";
import { DemoTabs } from "@/modules/settings/components/SettingsHub";
import { LiveEntries } from "@/modules/settings/components/LiveCostsTab";
import { useStoreFlags } from "@/shared/hooks/useStoreFlag";
import { CASH_FORECAST_FLAG, PROFIT_AND_LOSS_FLAG, VAT_FLAG, WHO_OWES_WHAT_FLAG } from "@/modules/shell/route-map";
import { useSession } from "@/modules/session/SessionProvider";
import { DoFirst } from "@/modules/advisor/DoFirst";
import { useDataSource, useDemoScenario } from "@/modules/demo-data/scenario";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { RestrictedState } from "@/shared/design-system";
import { DateRangeControl } from "@/shared/filters/DateRangeControl";
import { ExpensesScreen } from "@/modules/expenses/components/ExpensesScreen";
import { ProfitAndLossScreen } from "@/modules/profit-and-loss/ProfitAndLossScreen";
import { WhoOwesWhatScreen } from "@/modules/who-owes-what/WhoOwesWhatScreen";
import { VatScreen } from "@/modules/vat/VatScreen";
import { ReturnsToCheck } from "@/modules/returns/ReturnsToCheck";
import { CashForecast } from "./components/CashForecast";
import { PillNav } from "./PillNav";

export const FINANCE_TABS = [
  { id: "money", label: "Money in and out" },
  { id: "profit-and-loss", label: "Profit and loss" },
  { id: "who-owes-what", label: "Who owes what" },
  { id: "vat", label: "VAT" },
  { id: "entries", label: "Expenses" },
  { id: "returns", label: "Returns" },
  { id: "cash", label: "Cash forecast" },
  { id: "costs", label: "Costs" },
  { id: "economics", label: "Business economics" },
] as const;
type Tab = (typeof FINANCE_TABS)[number]["id"];
/** Tabs that show only while the store's switch is on. */
const SWITCH: Partial<Record<Tab, string>> = { "profit-and-loss": PROFIT_AND_LOSS_FLAG, "who-owes-what": WHO_OWES_WHAT_FLAG, vat: VAT_FLAG, cash: CASH_FORECAST_FLAG };
/** Tabs with their own month or days, so the page has no date control. */
const OWN_DATES: Tab[] = ["profit-and-loss", "who-owes-what", "vat", "entries", "returns", "cash"];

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

function Owes() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const [scenario] = useDemoScenario(store?.id);
  const demo = source !== "live";
  return store?.id ? <WhoOwesWhatScreen key={`${store.id}-${demo ? scenario : "live"}`} storeId={store.id} demo={demo} role={store.role} /> : null;
}

function Vat() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const [scenario] = useDemoScenario(store?.id);
  const demo = source !== "live";
  return store?.id ? <VatScreen key={`${store.id}-${demo ? scenario : "live"}`} storeId={store.id} demo={demo} role={store.role} /> : null;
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

function Statement() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const [scenario] = useDemoScenario(store?.id);
  const demo = source !== "live";
  return store?.id ? <ProfitAndLossScreen key={`${store.id}-${demo ? scenario : "live"}`} storeId={store.id} storeName={store.name} demo={demo} role={store.role} /> : null;
}

/* Finance: one sidebar item, up to nine tabs. Profit and loss, Who owes what, VAT and Cash forecast show only when the store has them. Cash forecast looks forward from today; Profit and loss and Expenses have their own month, so they have no date control. Returns lists every open one. Money in and out and Business economics are the Money screen's two views; Costs is the Settings costs editor; Cost per product and Calculators are the live cost list and what-if tools. Money is hidden from roles that may not see it. */
export function FinanceScreen() {
  const raw = useSearchParams().get("tab");
  const flagOn = useStoreFlags();
  // An old link to a tab that is not there opens the first one.
  const tabs = FINANCE_TABS.filter((t) => { const flag = SWITCH[t.id]; return !flag || flagOn(flag); });
  const tab: Tab = (tabs as readonly { id: string }[]).some((t) => t.id === raw) ? (raw as Tab) : "money";
  const canMoney = useCanViewMoney();
  const { store } = useSession();
  const [source] = useDataSource(store?.id), [scenario] = useDemoScenario(store?.id);
  const title = tab === "returns" ? "Returns to check" : FINANCE_TABS.find((t) => t.id === tab)!.label;
  return (
    <div className="mx-page" data-testid="finance-screen" data-tab={tab}>
      <PillNav base="/app/finance" tabs={tabs} active={tab} label="Finance sections" />
      <DsPageHeader title={title} preview={source !== "live"} actions={<><ScenarioSwitch live />{OWN_DATES.includes(tab) ? null : <DateRangeControl />}</>} />
      <div data-testid={`finance-${tab}`}>
        {!canMoney ? <RestrictedState title="Finance" what="Money in and out, costs and break-even figures." /> : (
          <>
            {tab === "money" ? <div className="mx-stack">{store ? <DoFirst key={store.id} storeId={store.id} area="MONEY" scope={`${source}|${scenario}`} /> : null}<EmbedPage pin="inout"><MoneyScreen /></EmbedPage></div> : null}
            {tab === "profit-and-loss" ? <Statement /> : null}
            {tab === "who-owes-what" ? <Owes /> : null}
            {tab === "vat" ? <Vat /> : null}
            {tab === "entries" ? <Expenses /> : null}
            {tab === "returns" ? <Returns /> : null}
            {tab === "cash" ? <Cash /> : null}
            {tab === "costs" ? <EmbedPage pin={null}><DemoTabs tab="costs" embedded /></EmbedPage> : null}
            {tab === "economics" ? <Economics /> : null}
          </>
        )}
      </div>
    </div>
  );
}
