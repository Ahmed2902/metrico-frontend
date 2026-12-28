"use client";

import { CostPerOrderLine } from "@/modules/business-performance/components/CostPerOrder";
import { RevenueBasisControl } from "./RevenueBasisControl";
import { MoneyFlowCard } from "./MoneyFlowCard";
import { CostsRow, WhatIfPanel } from "./CostsRow";
import { WhatIfLive } from "./WhatIfLive";
import { costBoardFromMetrics } from "../cost-board.model";
import { useMoneyBasis } from "../useMoneyBasis";
import { MoneyScreenGate } from "@/shared/components/MoneyGate";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Fragment, useState } from "react";
import { HideInEmbed, Badge, BarList, Card, DsPageHeader, EmptyState, KpiTile, PerformanceChart, SourceLabel, Tabs, Value, LoadingState } from "@/shared/design-system";
import { AreaPairChart, FlowChart, MetricCard, isUnknown } from "@/shared/design-system/kit";
import { plainMetric } from "@/modules/home/home-metrics";
import { carryFilters } from "@/shared/filters/shared-filters";
import Link from "next/link";
import { ComparedPage, ComparisonNote, useComparison } from "@/shared/filters/Comparison";
import { WhyMoved } from "@/modules/business-performance/WhyMoved";
import { inOutPoints, statementFlow } from "../money-flow.model";
import "./money-screen.css";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { Granularity, MoneyData, MoneyRow, WaterfallStep } from "@/modules/demo-data/types";
import { STATE_HELP, STATE_LABEL } from "@/modules/business-performance/business-performance.model";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { useSession } from "@/modules/session/SessionProvider";
import { LiveMoneyChannels } from "./LiveMoneyChannels";
import { LiveBusinessPerformance } from "./LiveBusinessPerformance";
import { dayText, itemText } from "@/modules/business-performance/ad-freshness.model";
import { formatStoreDate } from "@/shared/lib/store-time";
import { egp } from "@/shared/lib/display-currency";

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

function PeriodTable({ rows, knownThrough }: { rows: MoneyRow[]; /** Ad spend is read up to this day. */ knownThrough: string | null }) {
  const vat: [string, keyof MoneyRow][] = rows.some((r) => r.vat !== undefined) ? [["VAT", "vat"]] : [];
  const adVat: [string, keyof MoneyRow][] = rows.some((r) => r.adVat !== undefined) ? [["VAT on ads", "adVat"]] : [];
  const cols: [string, keyof MoneyRow][] = [["Gross", "gross"], ["Discounts", "discounts"], ["Refunds", "refunds"], ...vat, ["Net revenue", "net"], ["COGS", "cogs"], ["Ad spend", "adSpend"], ...adVat, ["Shipping", "shipping"], ["Payment fees", "paymentFees"], ["Fixed", "fixed"], ["Other", "other"], ["One-off", "oneOff"], ["Net profit", "profit"]];
  const total = (k: keyof MoneyRow) => rows.reduce((s, r) => s + (r[k] as number), 0);
  return (
    <div className="mx-table-wrap">
      <table className="mx-table mx-table-numeric" data-testid="money-table">
        <caption className="mx-table-caption">Amounts in EGP</caption>
        <thead><tr><th scope="col">Period</th>{cols.map(([h]) => <th key={h} scope="col" data-align="end">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r.label}><th scope="row"><span aria-hidden="true" className="mx-rowicon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 6h14v14H5zM5 10h14M9 3v5M15 3v5" /></svg></span> {r.label}{knownThrough !== null && r.to > knownThrough ? <small className="mx-at-least">Ad spend not complete yet</small> : null}</th>{cols.map(([h, k]) => <td key={h} data-align="end" data-tone={k === "profit" ? ((r[k] as number) >= 0 ? "good" : "bad") : k === "net" ? "good" : undefined}>{r.partial?.includes(k as never) ? <span title="Only the known part: some inputs are missing">≥ {num(r[k] as number)}</span> : num(r[k] as number)}</td>)}</tr>)}
        </tbody>
        <tfoot><tr><th scope="row">Total</th>{cols.map(([h, k]) => <td key={h} data-align="end"><strong>{num(total(k))}</strong></td>)}</tr></tfoot>
      </table>
    </div>
  );
}

/** Where every pound of gross sales goes, line by line, with what is left. */
function GrossFlow({ steps }: { steps: WaterfallStep[] }) {
  const flow = statementFlow(steps, egp);
  if (!flow || flow.outflows.every((p) => p.value <= 0)) return <p className="mx-note" style={{ margin: 0 }}>Not enough data to split gross sales.</p>;
  return (
    <div data-testid="gross-flow">
      <FlowChart inflows={flow.inflows} outflows={flow.outflows} ariaLabel={`Where gross sales go: ${flow.outflows.filter((p) => p.value > 0).map((p) => `${p.label} ${p.display}`).join(", ")}`} />
      {flow.loss !== null ? <p className="mx-note" style={{ margin: "var(--mx-space-3) 0 0" }}>Costs are higher than sales in this period, so net profit is negative ({signed(-flow.loss)}). The loss is drawn beside the sales.</p> : null}
      {flow.unknown.length ? <p className="mx-note" style={{ margin: "var(--mx-space-3) 0 0" }} data-testid="gross-flow-unknown">Not fully known: {flow.unknown.join(", ")}. Only the known part of each is drawn.</p> : null}
    </div>
  );
}

const icon = (d: string) => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const ICON = {
  revenue: icon("M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M9.5 10.5h4a1.5 1.5 0 0 1 0 3h-3"),
  costs: icon("M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"),
  profit: icon("M4 17l6-6 4 4 6-8M15 7h5v5"),
  margin: icon("M6 18 18 6M7.5 6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM16.5 15a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"),
};

/** How much of the cost picture is known, as a bar. */
const CoverageTrack = ({ value }: { value: number }) => <div className="mx-money-track" role="progressbar" aria-label="Cost coverage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} data-complete={value >= 1 || undefined}><span style={{ inlineSize: `${Math.min(100, value * 100)}%` }} /></div>;

/** A bucket's name on the chart: the day, the week it starts on, or the month. */
const bucketLabel = (r: MoneyRow, by: Granularity) => new Date(`${r.from}T00:00:00Z`).toLocaleDateString("en-US", by === "month" ? { month: "short", year: "numeric", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" });

export function MoneyScreen() {
  return (
    <MoneyScreenGate title="Money" description="Money in, every cost going out, and what is left, with the source of each number." what="Revenue, costs, fees, ad spend, profit and the statement for each period.">
      <ComparedPage><MoneyScreenBody /></ComparedPage>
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
  const money = useAreaData<MoneyData>("money", (c, r) => c.money(r, { basis: basis ?? undefined, compare: filters.compare }), `${basis ?? ""}|${filters.compare}`);
  const [granularity, setGranularity] = useState<Granularity | null>(null);
  const effective: Granularity = granularity ?? (filters.days <= 14 ? "day" : filters.days <= 92 ? "week" : "month");
  const table = useAreaData<MoneyRow[]>("money", (c, r) => c.moneyTable(r, effective, { basis: basis ?? undefined }), basis ?? "");
  const setTab = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === "inout") next.delete("tab"); else next.set("tab", id);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  const data = money.data;
  const { on: compare, note: compareNote } = useComparison(data);
  // The reason there is no change is said at the top of the page, so it is not said again here.
  const missing = (data?.dataQuality ?? []).filter((q) => q.message !== compareNote);
  const fresh = data?.adFreshness;
  const late = fresh?.knownThrough && table.data ? table.data.findIndex((r) => r.to > fresh.knownThrough!) : -1;
  const waiting = late >= 0 ? { from: late, text: `Ad spend not complete yet after ${dayText(fresh!.knownThrough!, data?.to ?? "")}` } : undefined;
  // The demo store sends its cost numbers ready; real data sends the Money metrics they are read from.
  const costBoard = data?.costBoard ?? costBoardFromMetrics(data?.metrics);
  const bosta = money.scenario === "bosta";
  // Without a courier nothing confirms delivery, whichever day the order is counted on.
  const revenueNote = !bosta ? "Delivery assumed: no courier connected" : data?.revenueBasis?.applied === "ORDER_PLACED" ? "Counted on the day the order was placed" : data?.revenueBasis?.deliveredBy === "MIXED" ? "Delivered orders, and older ones assumed" : "Delivered orders only";

  return (
    <div className="mx-page" data-testid="money-screen">
      <DsPageHeader title="Money" description="Money in, every cost going out, and what is left, with the source of each number." preview={money.isDemo} actions={<ScenarioSwitch live />} />
      {money.error ? <EmptyState title="Could not load Money" description={money.error} /> : !data ? <LoadingState /> : (
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            {
              id: "inout", label: "Money in and out",
              content: (
                <div className="mx-stack">
                  <ComparisonNote text={compareNote} />
                  {data.revenueBasis ? <RevenueBasisControl info={data.revenueBasis} value={basis ?? data.revenueBasis.applied} onChange={setBasis} format={egp} /> : null}
                  <section aria-label="Key numbers" className="mx-kpis" data-testid="money-kpis">
                    {data.metrics?.netRevenue
                      ? <MetricCard icon={ICON.revenue} comparison={compare} label="Net revenue" metric={data.metrics.netRevenue} format={egp} note={revenueNote} money />
                      : <KpiTile icon={ICON.revenue} label="Net revenue" state={data.revenue} format={egp} hint={revenueNote} />}
                    {costBoard ? <MetricCard icon={ICON.costs} comparison={compare} label="Total costs" metric={costBoard.total} format={egp} money unknownReason="One or more costs are not known" /> : null}
                    {data.metrics?.netProfit
                      ? <MetricCard icon={ICON.profit} comparison={compare} label="Net profit" metric={data.metrics.netProfit} format={signed} money note={fresh?.note ?? undefined} unknownReason={fresh?.stopped ? "Some days of ad spend are not known" : "One or more costs are not known"} />
                      : <KpiTile icon={ICON.profit} label="Net profit" state={data.netProfit} format={signed} hint={fresh?.note ?? undefined} />}
                    {data.metrics?.netProfit ? <MetricCard icon={ICON.margin} comparison={false} label="Net margin" metric={plainMetric(data.metrics.netProfit.share)} format={(n) => `${n < 0 ? "−" : ""}${Number(Math.abs(n).toFixed(1))}%`} unknownReason="Needs net profit" /> : null}
                  </section>
                  {fresh?.warnings.length ? <ul className="mx-plain mx-money-adwarn" role="status" data-testid="ad-spend-warnings">{fresh.warnings.map((w) => <li key={w}>{w} <Link className="mx-card-link" href="/app/integrations">Open Connections</Link></li>)}</ul> : null}
                  {data.live && costBoard?.returnFees && isUnknown(costBoard.returnFees) ? <p className="mx-plain mx-money-adwarn" role="status" data-testid="open-returns-note">Some returned orders have no answer yet, so what they cost you and your net profit are not known. <Link className="mx-card-link" href="/app/finance?tab=returns">Check these returns</Link></p> : null}
                  <WhyMoved why={data.why} />
                  <Card title="Where gross sales go" money>
                    <GrossFlow steps={data.waterfall} />
                  </Card>
                  <div className="mx-split">
                    <Card title="Money in and out" money>
                      <div data-testid="money-in-out" className="mx-money-inout">
                        {!table.data ? <LoadingState /> : table.data.length === 0 ? <EmptyState title="No periods to draw" description="Nothing was recorded on these dates." /> : (
                          <AreaPairChart points={inOutPoints(table.data, (r) => bucketLabel(r, effective))} labelA="Money in" labelB="Money out" format={egp} ariaLabel={`Net revenue against every cost, by ${effective}`} waiting={waiting} />
                        )}
                        <dl className="mx-tiles">
                          <div><dt><span className="mx-swatch" style={{ background: "var(--mx-chart-1)" }} aria-hidden="true" /> Money in (net revenue)</dt><dd><Value state={data.revenue} format={egp} /></dd></div>
                          <div><dt><span className="mx-swatch" style={{ background: "var(--mx-chart-2)" }} aria-hidden="true" /> Money out (total costs)</dt><dd>{costBoard ? (isUnknown(costBoard.total) ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : egp(costBoard.total.value as number)) : <span className="mx-unknown" data-value-state="unknown">Unknown</span>}</dd></div>
                        </dl>
                        {data.live && costBoard?.returnFees?.value ? <p className="mx-note" style={{ margin: 0 }}>Losses on returned parcels are not in money out. They are shown apart, under Total costs.</p> : null}
                      </div>
                    </Card>
                    <Card title="How complete your costs are" actions={<Link className="mx-card-link" href={carryFilters("/app/finance?tab=costs", params)}>Open costs</Link>}>
                      <div className="mx-money-coverage">
                        <KpiTile label="Cost coverage" state={data.costCoverage} format={pct} hint="Share of orders where every product has a known cost" />
                        {"value" in data.costCoverage && typeof data.costCoverage.value === "number" ? <CoverageTrack value={data.costCoverage.value} /> : null}
                        {!("value" in data.shippingProfitLoss) || data.shippingProfitLoss.value !== 0
                          ? <KpiTile label={`Shipping profit or loss (${data.shippingSource})`} state={data.shippingProfitLoss} format={signed} hint="What customers paid minus what the courier charged" />
                          : <KpiTile label="Shipping profit or loss" state={{ kind: "number", value: 0, source: "shopify" }} format={egp} hint={`Shipping cost is the ${data.shippingSource.toLowerCase()}, so there is no difference to show.`} />}
                      </div>
                    </Card>
                  </div>
                  {costBoard ? <CostsRow compare={compare} board={costBoard} currency={data?.currency} live={data.live} /> : null}
                  {data.moneyFlow ? <MoneyFlowCard flow={data.moneyFlow} format={signed} /> : null}
                  <Card title="From gross sales to net profit" padded={false}>
                    <Waterfall steps={data.waterfall} />
                    {data.vatCollected ? <p className="mx-note mx-money-vat" data-testid="vat-collected">All VAT customers paid, shipping included: <strong><Value state={data.vatCollected.amount} format={egp} /></strong>.{data.vatCollected.atLeast ? ` At least ${egp(data.vatCollected.atLeast)}.` : ""} It is shown for information and not taken off again. If your product costs have VAT in them, <Link className="mx-card-link" href="/app/finance?tab=vat">say so on the VAT page</Link>.</p> : null}
                  </Card>
                  <CostPerOrderLine />
                  <HideInEmbed>{data?.live && store ? <WhatIfLive key={`wi-${store.id}`} storeId={store.id} /> : costBoard ? <WhatIfPanel /> : null}</HideInEmbed>
                  {data.live && store ? <LiveMoneyChannels key={store.id} storeId={store.id} /> : null}
                  {data.live ? (
                    <Card title="What this statement could not work out">
                      <ul className="mx-plain" data-testid="money-data-quality">
                        {missing.length === 0 ? <li className="mx-note">Nothing is missing for this period.</li> : missing.map((q) => (
                          <li key={`${q.code}-${q.provider ?? ""}`} data-code={q.code}><Badge tone={q.severity === "WARNING" ? "warning" : "neutral"}>{q.severity === "WARNING" ? "Check" : "Note"}</Badge> {itemText(q, data.to ?? "")}{q.count ? <span className="mx-note"> ({q.count})</span> : null}</li>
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
                    {table.data ? <PeriodTable rows={table.data} knownThrough={fresh?.knownThrough ?? null} /> : <LoadingState />}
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
