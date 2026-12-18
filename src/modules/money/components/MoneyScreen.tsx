"use client";

import { CostPerOrderLine } from "@/modules/business-performance/components/CostPerOrder";
import { RevenueBasisControl } from "./RevenueBasisControl";
import { MoneyFlowCard } from "./MoneyFlowCard";
import { CostsRow, WhatIfPanel } from "./CostsRow";
import { WhatIfLive } from "./WhatIfLive";
import { costBoardFromMetrics } from "../cost-board.model";
import { useMoneyBasis } from "../useMoneyBasis";
import { MoneyScreenGate } from "@/shared/components/MoneyGate";
import { guardMoney } from "@/shared/lib/money-access";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Fragment, useState } from "react";
import { HideInEmbed, Badge, BarList, Card, DsPageHeader, EmptyState, KpiTile, PerformanceChart, SourceLabel, StackedBar, Tabs, Value } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { Granularity, MoneyData, MoneyRow, WaterfallStep } from "@/modules/demo-data/types";
import { STATE_HELP, STATE_LABEL } from "@/modules/business-performance/business-performance.model";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { useSession } from "@/modules/session/SessionProvider";
import { LiveMoneyChannels } from "./LiveMoneyChannels";
import { LiveBusinessPerformance } from "./LiveBusinessPerformance";
import { formatStoreDate } from "@/shared/lib/store-time";

const egp = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const signed = (n: number) => `${n < 0 ? "−" : ""}${egp(Math.abs(n))}`;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const TABS = ["inout", "performance"] as const;
/** Costs read as negative in the waterfall. Placeholders (Unknown, Connect a courier) stay as they are. */
function negate<T extends { kind: string }>(state: T, flip = true): T {
  // The Source column names the source, so the amount itself carries no second badge.
  if (state.kind === "number") state = { ...state, source: undefined };
  if (!flip) return state;
  return "value" in state && typeof (state as { value?: unknown }).value === "number" ? ({ ...state, value: -(state as unknown as { value: number }).value } as T) : state;
}

function Waterfall({ steps }: { steps: WaterfallStep[] }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const gross = Math.max(1, ...steps.map((s) => (s.amount.kind !== "connect-courier" && s.amount.kind !== "unknown" ? Math.abs(s.amount.value ?? 0) : 0)));
  return (
    <div className="mx-table-wrap">
      <table className="mx-table mx-waterfall" data-testid="waterfall">
        <caption className="mx-visually-hidden">Money in and out, from gross sales to net profit</caption>
        <thead><tr><th scope="col">Line</th><th scope="col">Share of gross sales</th><th scope="col" data-align="end">Amount</th><th scope="col">Source</th></tr></thead>
        <tbody>
          {steps.map((s) => {
            const value = s.amount.kind === "connect-courier" || s.amount.kind === "unknown" ? 0 : s.amount.value ?? 0;
            const width = Math.min(100, (Math.abs(value) / gross) * 100);
            const negative = s.kind === "minus";
            return (
              <Fragment key={s.id}>
                <tr data-step={s.id} data-kind={s.kind}>
                  <th scope="row" className={s.kind === "total" ? "mx-wf-total" : undefined}>
                    {s.children?.length ? (
                      <button type="button" className="mx-link-button" aria-expanded={Boolean(open[s.id])} onClick={() => setOpen({ ...open, [s.id]: !open[s.id] })}>{open[s.id] ? "▾" : "▸"} {s.label}</button>
                    ) : s.label}
                  </th>
                  <td><span className="mx-wf-track" aria-hidden="true"><span className={`mx-wf-bar mx-wf-${s.kind}`} style={{ inlineSize: `${width}%` }} /></span></td>
                  <td data-align="end">
                    <Value state={negate(s.amount, negative)} format={signed} />
                    {s.atLeast !== undefined && s.atLeast !== 0 ? <small className="mx-at-least" data-testid={`at-least-${s.id}`}>At least {egp(s.atLeast)}</small> : null}
                    {s.coverage && s.coverage.total > 0 && s.coverage.known < s.coverage.total ? <small className="mx-at-least">{s.coverage.known} of {s.coverage.total} known</small> : null}
                  </td>
                  <td>{s.source ? <SourceLabel source={s.source} /> : s.sourceLabel ?? ""}{s.notes?.length ? <small className="mx-at-least">{s.notes.join(" ")}</small> : null}</td>
                </tr>
                {open[s.id] ? s.children!.map((c) => (
                  <tr key={`${s.id}-${c.name}`} className="mx-wf-child">
                    <th scope="row">{c.name}</th>
                    <td><span className="mx-wf-track" aria-hidden="true"><span className={`mx-wf-bar mx-wf-${s.kind}`} style={{ inlineSize: `${Math.min(100, (Math.abs(c.amount.kind === "connect-courier" || c.amount.kind === "unknown" ? 0 : c.amount.value ?? 0) / gross) * 100)}%`, opacity: 0.75 }} /></span></td>
                    <td data-align="end"><Value state={negate(c.amount)} format={signed} /></td>
                    <td>{c.source ? <SourceLabel source={c.source} /> : c.sourceLabel ?? ""}</td>
                  </tr>
                )) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PeriodTable({ rows }: { rows: MoneyRow[] }) {
  const cols: [string, keyof MoneyRow][] = [["Gross", "gross"], ["Discounts", "discounts"], ["Refunds", "refunds"], ["Net revenue", "net"], ["COGS", "cogs"], ["Ad spend", "adSpend"], ["Shipping", "shipping"], ["Payment fees", "paymentFees"], ["Fixed", "fixed"], ["One-off", "other"], ["Net profit", "profit"]];
  const total = (k: keyof MoneyRow) => rows.reduce((s, r) => s + (r[k] as number), 0);
  return (
    <div className="mx-table-wrap">
      <table className="mx-table mx-table-numeric" data-testid="money-table">
        <caption className="mx-table-caption">Amounts in EGP</caption>
        <thead><tr><th scope="col">Period</th>{cols.map(([h]) => <th key={h} scope="col" data-align="end">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r.label}><th scope="row"><span aria-hidden="true" className="mx-rowicon">📅</span> {r.label}</th>{cols.map(([h, k]) => <td key={h} data-align="end" data-tone={k === "profit" ? ((r[k] as number) >= 0 ? "good" : "bad") : k === "net" ? "good" : undefined}>{r.partial?.includes(k as never) ? <span title="Only the known part: some inputs are missing">≥ {num(r[k] as number)}</span> : num(r[k] as number)}</td>)}</tr>)}
        </tbody>
        <tfoot><tr><th scope="row">Total</th>{cols.map(([h, k]) => <td key={h} data-align="end"><strong>{num(total(k))}</strong></td>)}</tr></tfoot>
      </table>
    </div>
  );
}

const SPLIT: { id: string; label: string; color: string }[] = [
  { id: "discounts", label: "Discounts", color: "#98a2b3" },
  { id: "refunds", label: "Refunds and returns", color: "#c6ccd6" },
  { id: "cogs", label: "COGS", color: "var(--mx-chart-1)" },
  { id: "ads", label: "Ad spend", color: "var(--mx-chart-2)" },
  { id: "shipping", label: "Shipping", color: "var(--mx-chart-4)" },
  { id: "fees", label: "Payment fees", color: "#6f93e6" },
  { id: "fixed", label: "Fixed monthly costs", color: "#7d8696" },
  { id: "other", label: "One-off expenses", color: "#aab1bd" },
  { id: "profit", label: "Net profit", color: "var(--mx-chart-3)" },
];

/** Every line of the waterfall as a share of gross sales, so the profit picture reads at a glance. Placeholders and losses stay out of the bar. */
function GrossSplit({ steps }: { steps: WaterfallStep[] }) {
  const value = (id: string) => { const a = steps.find((x) => x.id === id)?.amount; return a && "value" in a && typeof a.value === "number" ? a.value : null; };
  const gross = value("gross") ?? 0;
  const parts = SPLIT.map((p) => ({ ...p, value: Math.max(0, value(p.id) ?? 0) })).filter((p) => p.value > 0);
  if (gross <= 0 || parts.length === 0) return <p className="mx-note">Not enough data to split gross sales.</p>;
  const profit = value("profit");
  return (
    <div className="mx-stack">
      <StackedBar
        ariaLabel={`Where ${egp(gross)} of gross sales goes: ${parts.map((p) => `${p.label} ${egp(p.value)}`).join(", ")}`}
        segments={parts.map((p) => ({ label: p.label, value: p.value, color: p.color, display: `${Math.round((p.value / gross) * 100)}% · ${egp(p.value)}` }))}
      />
      {profit !== null && profit < 0 ? <p className="mx-note">Costs are higher than sales in this period, so net profit is negative ({signed(profit)}) and is not drawn in the bar.</p> : null}
    </div>
  );
}

export function MoneyScreen() {
  return (
    <MoneyScreenGate title="Money" description="Money in, every cost going out, and what is left, with the source of each number." what="Revenue, costs, fees, ad spend, profit and the statement for each period.">
      <MoneyScreenBody />
    </MoneyScreenGate>
  );
}

function MoneyScreenBody() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { filters, timeZone } = useSharedFilters();
  const { store } = useSession();
  const tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as (typeof TABS)[number]) : "inout";
  const [basis, setBasis] = useMoneyBasis();
  const money = useAreaData<MoneyData>("money", (c, r) => c.money(r, { basis }), basis);
  const [granularity, setGranularity] = useState<Granularity | null>(null);
  const effective: Granularity = granularity ?? (filters.days <= 14 ? "day" : filters.days <= 92 ? "week" : "month");
  const table = useAreaData<MoneyRow[]>("money", (c, r) => c.moneyTable(r, effective, { basis }), basis);
  const setTab = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === "inout") next.delete("tab"); else next.set("tab", id);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  const data = money.data;
  // The demo store sends its cost numbers ready; real data sends the Money metrics they are read from.
  const costBoard = data?.costBoard ?? costBoardFromMetrics(data?.metrics);
  const bosta = money.scenario === "bosta";

  return (
    <div className="mx-page" data-testid="money-screen">
      <DsPageHeader title="Money" description="Money in, every cost going out, and what is left, with the source of each number." preview={money.isDemo} actions={<ScenarioSwitch live />} />
      {money.error ? <EmptyState title="Could not load Money" description={money.error} /> : !data ? <EmptyState title="Loading…" /> : (
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            {
              id: "inout", label: "Money in and out",
              content: (
                <div className="mx-stack">
                  {data.revenueBasis ? <RevenueBasisControl info={data.revenueBasis} value={basis} onChange={setBasis} format={egp} /> : null}
                  <div className="mx-grid">
                    <KpiTile label="Net revenue" spark={data.expectedByDay.map((d) => d.amount)} sparkColor="var(--mx-chart-1)" state={data.revenue} format={egp} hint={data.revenueBasis?.applied === "ORDER_PLACED" ? "Counted on the day the order was placed" : bosta ? "Delivered orders only" : "Delivery assumed: no courier connected"} />
                    <KpiTile label="Net profit" state={data.netProfit} format={egp} hint="After every cost below" />
                    <KpiTile label="Cost coverage" state={data.costCoverage} format={pct} hint="Share of orders where every product has a known cost" />
                    {!("value" in data.shippingProfitLoss) || data.shippingProfitLoss.value !== 0
                      ? <KpiTile label={`Shipping profit or loss (${data.shippingSource})`} state={data.shippingProfitLoss} format={signed} hint="What customers paid minus what the courier charged" />
                      : <KpiTile label="Shipping profit or loss" state={{ kind: "number", value: 0, source: "shopify" }} format={egp} hint={`Shipping cost is the ${data.shippingSource.toLowerCase()}, so there is no difference to show.`} />}
                  </div>
                  {costBoard ? <CostsRow board={costBoard} currency={data?.currency} /> : null}
                  {data.moneyFlow ? <MoneyFlowCard flow={data.moneyFlow} format={signed} /> : null}
                  <Card title="Where gross sales go">
                    <GrossSplit steps={data.waterfall} />
                  </Card>
                  <Card title="From gross sales to net profit" padded={false}><Waterfall steps={data.waterfall} /></Card>
                  <CostPerOrderLine />
                  <HideInEmbed>{data?.live && store ? <WhatIfLive key={`wi-${store.id}`} storeId={store.id} /> : costBoard ? <WhatIfPanel /> : null}</HideInEmbed>
                  {data.live && store ? <LiveMoneyChannels key={store.id} storeId={store.id} /> : null}
                  {data.live ? (
                    <Card title="What this statement could not work out">
                      <ul className="mx-plain" data-testid="money-data-quality">
                        {(data.dataQuality ?? []).length === 0 ? <li className="mx-note">Nothing is missing for this period.</li> : (data.dataQuality ?? []).map((q) => (
                          <li key={q.code} data-code={q.code}><Badge tone={q.severity === "WARNING" ? "warning" : "neutral"}>{q.severity === "WARNING" ? "Check" : "Note"}</Badge> {q.message}{q.count ? <span className="mx-note"> ({q.count})</span> : null}</li>
                        ))}
                        {data.refusedOrdersMessage ? <li data-code="REFUSED_ORDER_LOSSES"><Badge tone="neutral">Refused orders</Badge> {data.refusedOrdersMessage}</li> : null}
                      </ul>
                    </Card>
                  ) : null}
                  <Card
                    title="By period"
                    actions={
                      <label className="mx-filter-field"><span>Group by</span>
                        <select aria-label="Group by" value={effective} onChange={(e) => setGranularity(e.target.value as Granularity)}>
                          <option value="day">Day</option><option value="week">Week</option><option value="month">Month</option>
                        </select>
                      </label>
                    }
                    padded={false}
                  >
                    {table.data ? <PeriodTable rows={table.data} /> : <EmptyState title="Loading…" />}
                  </Card>
                  <p className="mx-note">Past reports never change when a cost changes: each cost applies from its effective date. Custom costs under a category add up into it and stay visible line by line.</p>
                </div>
              ),
            },
            {
              id: "performance", label: "Business performance",
              content: data.live && store ? <LiveBusinessPerformance key={store.id} storeId={store.id} /> : (
                <div className="mx-stack">
                  <Card title="Expected revenue by order date">
                    <PerformanceChart
                      title="Daily"
                      dates={data.expectedByDay.map((d) => d.date)}
                      labels={data.expectedByDay.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }))}
                      longLabels={data.expectedByDay.map((d) => formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
                      metrics={[{ key: "expected", label: "Expected revenue", color: "var(--mx-chart-1)", values: data.expectedByDay.map((d) => d.amount), format: egp, note: data.revenueBasis?.applied === "ORDER_PLACED" ? "Counted on the day the order was placed" : bosta ? "Courier-confirmed where delivered" : "Net revenue per order date, delivery assumed" }]}
                    />
                    <p className="mx-visually-hidden">{`Net revenue expected per order date from ${formatStoreDate(filters.from, timeZone)} to ${formatStoreDate(filters.to, timeZone)}.`}</p>
                  </Card>
                  <div className="mx-grid mx-grid-2">
<Card title="Share of revenue by state">
                    <BarList
                      ariaLabel="Revenue by state"
                      items={data.revenueStates.filter((x) => x.amount.kind !== "unknown" && x.amount.kind !== "connect-courier").map((x) => ({ key: x.state, label: STATE_LABEL[x.state], value: "value" in x.amount && typeof x.amount.value === "number" ? x.amount.value : 0, display: "value" in x.amount && typeof x.amount.value === "number" ? egp(x.amount.value) : "", sub: `${x.orders} orders`, color: x.state === "DELIVERED" ? "var(--mx-chart-3)" : x.state === "ASSUMED" ? "var(--mx-chart-1)" : x.state === "EXCLUDED" ? "#98a2b3" : "var(--mx-chart-2)" }))}
                    />
                  </Card>
                  <Card title="Revenue by state" padded={false}>
                    <div className="mx-table-wrap">
                      <table className="mx-table">
                        <caption className="mx-visually-hidden">Revenue by state</caption>
                        <thead><tr><th scope="col">State</th><th scope="col" data-align="end">Orders</th><th scope="col" data-align="end">Amount</th><th scope="col">What it means</th></tr></thead>
                        <tbody>
                          {data.revenueStates.map((s) => (
                            <tr key={s.state}><th scope="row">{STATE_LABEL[s.state]}</th><td data-align="end">{s.orders}</td><td data-align="end"><Value state={s.amount} format={egp} /></td><td>{STATE_HELP[s.state]}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                  </div>
                </div>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
