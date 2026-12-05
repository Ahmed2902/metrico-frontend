"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Fragment, useState } from "react";
import { Card, ChartFrame, ChartLegend, DsPageHeader, EmptyState, KpiTile, LineChart, SourceLabel, Tabs, Value, type LineSeries } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { Granularity, MoneyData, MoneyRow, WaterfallStep } from "@/modules/demo-data/types";
import { STATE_HELP, STATE_LABEL } from "@/modules/business-performance/business-performance.model";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";

const egp = (n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`;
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
                  </td>
                  <td>{s.source ? <SourceLabel source={s.source} /> : s.sourceLabel ?? ""}</td>
                </tr>
                {open[s.id] ? s.children!.map((c) => (
                  <tr key={`${s.id}-${c.name}`} className="mx-wf-child">
                    <th scope="row">{c.name}</th><td />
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
          {rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th>{cols.map(([h, k]) => <td key={h} data-align="end">{num(r[k] as number)}</td>)}</tr>)}
        </tbody>
        <tfoot><tr><th scope="row">Total</th>{cols.map(([h, k]) => <td key={h} data-align="end"><strong>{num(total(k))}</strong></td>)}</tr></tfoot>
      </table>
    </div>
  );
}

export function MoneyScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { filters, timeZone } = useSharedFilters();
  const tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as (typeof TABS)[number]) : "inout";
  const money = useAreaData<MoneyData>("money", (c, r) => c.money(r));
  const [granularity, setGranularity] = useState<Granularity | null>(null);
  const effective: Granularity = granularity ?? (filters.days <= 14 ? "day" : filters.days <= 92 ? "week" : "month");
  const table = useAreaData<MoneyRow[]>("money", (c, r) => c.moneyTable(r, effective));
  const setTab = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === "inout") next.delete("tab"); else next.set("tab", id);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  const data = money.data;
  const bosta = money.scenario === "bosta";
  const series: LineSeries[] = data ? [{ name: "Expected revenue by order date", color: "var(--mx-chart-1)", values: data.expectedByDay.map((d) => d.amount) }] : [];

  return (
    <div className="mx-page" data-testid="money-screen">
      <DsPageHeader title="Money" description="Money in, every cost going out, and what is left, with the source of each number." preview actions={<ScenarioSwitch />} />
      {money.error ? <EmptyState title="Could not load Money" description={money.error} /> : !data ? <EmptyState title="Loading…" /> : (
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            {
              id: "inout", label: "Money in and out",
              content: (
                <div className="mx-stack">
                  <div className="mx-grid">
                    <KpiTile label="Net revenue" state={data.revenue} format={egp} hint={bosta ? "Delivered orders only" : "Delivery assumed: no courier connected"} />
                    <KpiTile label="Net profit" state={data.netProfit} format={egp} hint="After every cost below" />
                    <KpiTile label="Cost coverage" state={data.costCoverage} format={pct} hint="Share of orders where every product has a known cost" />
                    {"value" in data.shippingProfitLoss && data.shippingProfitLoss.value !== 0
                      ? <KpiTile label={`Shipping profit or loss (${data.shippingSource})`} state={data.shippingProfitLoss} format={signed} hint="What customers paid minus what the courier charged" />
                      : <KpiTile label="Shipping profit or loss" state={{ kind: "number", value: 0, source: "shopify" }} format={egp} hint={`Shipping cost is the ${data.shippingSource.toLowerCase()}, so there is no difference to show.`} />}
                  </div>
                  <Card title="From gross sales to net profit" padded={false}><Waterfall steps={data.waterfall} /></Card>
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
              content: (
                <div className="mx-stack">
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
                  <ChartFrame
                    title="Expected revenue by order date"
                    summary={`Net revenue expected per order date from ${formatStoreDate(filters.from, timeZone)} to ${formatStoreDate(filters.to, timeZone)}.`}
                    legend={<ChartLegend series={series} />}
                  >
                    <LineChart labels={data.expectedByDay.map((d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }))} series={series} format={(n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)))} />
                  </ChartFrame>
                  <p className="mx-classic-link"><Link href={carryFilters("/app/money/classic", params)}>Open the classic Business performance page with live store data</Link></p>
                </div>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
