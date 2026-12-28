"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect } from "react";
import { DsPageHeader, EmbedPage, RestrictedState } from "@/shared/design-system";
import { Drawer } from "@/shared/design-system/Interactive";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { MoneyScreen } from "@/modules/money/components/MoneyScreen";
import { useStoreFlags } from "@/shared/hooks/useStoreFlag";
import { CASH_FORECAST_FLAG, PROFIT_AND_LOSS_FLAG, WHO_OWES_WHAT_FLAG } from "@/modules/shell/route-map";
import { useSession } from "@/modules/session/SessionProvider";
import { DoFirst } from "@/modules/advisor/DoFirst";
import { useDataSource, useDemoScenario } from "@/modules/demo-data/scenario";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { DateRangeControl } from "@/shared/filters/DateRangeControl";
import { ProfitAndLossScreen } from "@/modules/profit-and-loss/ProfitAndLossScreen";
import { OwesCard, WhoOwesWhatScreen } from "@/modules/who-owes-what/WhoOwesWhatScreen";
import { CostsExpensesScreen } from "@/modules/costs-expenses/CostsExpensesScreen";
import { CostSettings } from "@/modules/costs-expenses/CostSettings";
import { BuyingPlan } from "@/modules/products/components/BuyingPlan";
import { CashCard } from "./components/CashCard";
import { CashForecast } from "./components/CashForecast";
import { PillNav } from "./PillNav";
import { financeHref, financePlace, isOldFinanceTab, type FinancePlace } from "./finance-links";

export const FINANCE_TABS = [
  { id: "money", label: "Overview" },
  { id: "expenses", label: "Costs and expenses" },
  { id: "profit-and-loss", label: "Profit and loss" },
] as const;
const TITLE = { order: "What to order", settings: "Cost settings", cash: "Cash forecast" } as const;

/* Finance: three pages. Overview is what comes in and goes out, who owes what and the cash ahead. Costs and expenses is everything that costs money, what to order and the cost settings.
   Profit and loss is the statement. A link to one of the pages there used to be opens the place it moved to. */
export function FinanceScreen() {
  const params = useSearchParams(), router = useRouter(), flagOn = useStoreFlags(), canMoney = useCanViewMoney();
  const { store } = useSession();
  const [source] = useDataSource(store?.id), [scenario] = useDemoScenario(store?.id);
  const asked = financePlace(params), tabs = FINANCE_TABS.filter((t) => t.id !== "profit-and-loss" || flagOn(PROFIT_AND_LOSS_FLAG));
  // An old link to a page the store does not have opens the first one.
  const place: FinancePlace = tabs.some((t) => t.id === asked.tab) && (asked.view !== "cash" || flagOn(CASH_FORECAST_FLAG)) ? asked : { tab: "money" };
  const { tab, view } = place, old = params.get("tab");
  useEffect(() => { if (isOldFinanceTab(old)) router.replace(financeHref(financePlace(new URLSearchParams(window.location.search)), window.location.search), { scroll: false }); }, [old, router]);
  const go = useCallback((next: FinancePlace) => router.push(financeHref(next, window.location.search), { scroll: false }), [router]);
  const closeOwes = useCallback(() => go({ tab: "money" }), [go]);
  const chooseMonth = useCallback((month: string | null) => { const q = new URLSearchParams(window.location.search); if (month) q.set("month", month); else q.delete("month"); router.replace(`/app/finance?${q}`, { scroll: false }); }, [router]);

  const demo = source !== "live", key = `${store?.id}-${demo ? scenario : "live"}`, timeZone = store?.ianaTimezone ?? "UTC", currency = store?.currencyCode ?? "EGP", shared = { storeId: store?.id ?? "", demo, role: store?.role };
  const owesOn = flagOn(WHO_OWES_WHAT_FLAG), cashOn = flagOn(CASH_FORECAST_FLAG), href = (next: FinancePlace) => financeHref(next, params);
  const title = view ? TITLE[view] : FINANCE_TABS.find((t) => t.id === tab)!.label;
  return (
    <div className="mx-page" data-testid="finance-screen" data-tab={tab} data-view={view}>
      <PillNav base="/app/finance" tabs={tabs} active={tab} label="Finance sections" />
      <DsPageHeader title={title} preview={demo} actions={<><ScenarioSwitch live />{tab === "money" && !view ? <DateRangeControl /> : null}</>} />
      <div data-testid={`finance-${tab}`}>
        {!canMoney ? <RestrictedState title="Finance" what="Money in and out, costs and break-even figures." /> : !store ? null : (
          <div className="mx-stack">
            {tab === "money" && view === "cash" ? <><div><Link className="mx-card-link" href={href({ tab: "money" })}>Back to Overview</Link></div><CashForecast key={key} {...shared} timeZone={timeZone} /></>
              : tab === "money" ? <>
                <DoFirst key={store.id} storeId={store.id} area="MONEY" scope={`${source}|${scenario}`} />
                <EmbedPage pin="inout"><MoneyScreen ahead={owesOn || cashOn ? <div className="mx-halves" data-testid="finance-ahead">{owesOn ? <OwesCard key={`owes-${key}-${place.open ?? ""}`} {...shared} onOpen={() => go({ tab: "money", open: "owes" })} /> : null}{cashOn ? <CashCard key={`cash-${key}`} {...shared} href={href({ tab: "money", view: "cash" })} /> : null}</div> : null} /></EmbedPage>
                <Drawer open={place.open === "owes" && owesOn} onClose={closeOwes} title="Who owes what"><WhoOwesWhatScreen key={`all-${key}`} {...shared} /></Drawer>
              </> : null}
            {tab === "expenses" ? <>
              <nav aria-label="Costs and expenses" className="mx-finance-views">
                <Link href={href({ tab: "expenses" })} aria-current={!view ? "page" : undefined} scroll={false}>By month</Link>
                <Link href={href({ tab: "expenses", view: "order" })} aria-current={view === "order" ? "page" : undefined} scroll={false}>What to order</Link>
                <Link href={href({ tab: "expenses", view: "settings" })} aria-current={view === "settings" ? "page" : undefined} scroll={false}>Cost settings</Link>
              </nav>
              {view === "order" ? <BuyingPlan key={key} {...shared} timeZone={timeZone} /> : view === "settings" ? <CostSettings key={key} {...shared} currency={currency} timeZone={timeZone} part={place.part ?? "costs"} />
                : <CostsExpensesScreen key={key} {...shared} timeZone={timeZone} month={params.get("month")} onMonth={chooseMonth} />}
            </> : null}
            {tab === "profit-and-loss" ? <ProfitAndLossScreen key={key} {...shared} storeName={store.name} /> : null}
          </div>
        )}
      </div>
    </div>
  );
}
