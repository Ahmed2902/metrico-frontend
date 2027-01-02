"use client";

import { SegmentsCards } from "./SegmentsCards";
import "@/modules/reports/components/report-layout.css";
import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelChip, DataTable, DsPageHeader, EmptyState, KpiTile, PerformanceChart, ProductCell, ScoreRing, StackedBar, type Column, type ValueState, LoadingState, UnknownValue } from "@/shared/design-system";
import { EmptyChart, GaugeCard, LineIcon } from "@/shared/design-system/kit";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { CustomersBoardView } from "./CustomersBoard";
import { ComparisonShown } from "@/shared/design-system/kit/comparison";
import { ComparedPage, ComparisonNote, useComparison } from "@/shared/filters/Comparison";
import { compareQuery, comparisonNoteOf } from "@/shared/filters/compare";
import { customersBoardFromSummary } from "../customers-board.model";
import { getCustomers, type BreakdownGroup, type CustomersResponse, type Sum } from "../customers.api";
import { averageRetention, changeText, cohortCell, cohortHeat, describePer, describeSum, monthLabel, money, percent, withoutPreviousCustomers, type CohortMeasure } from "../customers.model";

/* The real Customers screen: counts, rates and amounts only. No customer is ever shown (no names, emails, phones or ids).
   A missing number is Unknown, never 0. A cohort month that has not happened yet is a dash. */

const MEASURE_LABEL: Record<CohortMeasure, string> = { retention: "Retention %", revenue: "Net revenue per customer so far (LTV)", contribution: "Contribution per customer so far" };

/** Why customers are missing and what to do about it, in the server's words. Nothing when the server gave no reason. */
function WhyMissing({ why }: { why?: { cause: string; message: string; nextStep: string } | null }) {
  if (!why) return null;
  return (
    <div className="mx-card-note" role="status" data-testid="identity-why" data-cause={why.cause} style={{ padding: "var(--mx-space-3)", border: "1px solid var(--mx-warning)", borderRadius: "var(--mx-radius)" }}>
      <strong>{why.message}</strong>
      <p style={{ margin: "4px 0 0" }}>{why.nextStep}</p>
    </div>
  );
}

export function LiveCustomersScreen({ storeId }: { storeId: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<CustomersResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [measure, setMeasure] = useState<CohortMeasure>("retention");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getCustomers(storeId, { from: filters.from, to: filters.to, ...compareQuery(filters.compare) })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load Customers."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, filters.compare, attempt]);

  return (
    <div className="mx-page" data-testid="customers-screen">
      <DsPageHeader title="Customers" description="Aggregate customer analytics. No names, emails, phone numbers or addresses are shown anywhere." actions={<ScenarioSwitch live />} />
      <div className="mx-stack" data-testid="customers-live">
        {error ? <EmptyState title="Could not load Customers" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <LoadingState /> : <Body d={data} measure={measure} setMeasure={setMeasure} />}
      </div>
    </div>
  );
}

function sumState(sum: Sum, assumed: boolean): ValueState {
  if (sum.state !== "KNOWN" || sum.amount === null) return { kind: "unknown" };
  return assumed ? { kind: "assumed", value: sum.amount } : { kind: "number", value: sum.amount, source: "shopify" };
}

function Body({ d: answer, measure, setMeasure }: { d: CustomersResponse; measure: CohortMeasure; setMeasure(m: CohortMeasure): void }) {
  const { on, note, compare } = useComparison({ comparedWith: answer.previous?.range, comparisonNote: comparisonNoteOf(answer.dataQuality) });
  const d = on ? answer : withoutPreviousCustomers(answer);
  // The reason there is no change is said at the top of the page, so it is not said again below.
  const quality = d.dataQuality.filter((q) => q.message !== note);
  const against = compare === "year" ? "the same dates last year" : "previous period";
  const cur = d.currency;
  const p = d.period, prev = d.previous;
  const captured = d.identity.state !== "NOT_CAPTURED";
  // Without a courier revenue is counted when the order is created, so it carries the Assumed label. With one, only delivered orders count.
  const assumed = d.basis.revenueTiming === "ASSUMED_AT_ORDER_CREATION";
  const aov = (value: number): ValueState => (assumed ? { kind: "assumed", value } : { kind: "number", value, source: "shopify" });
  const fmtMoney = (n: number) => money(n, cur);
  const partialHint = (s: Sum) => { const x = describeSum(s, cur); return x.known ? undefined : [x.atLeast, x.coverage].filter(Boolean).join(" · ") || undefined; };
  const retentionAvg = averageRetention(d.cohorts.items, d.cohorts.maxMonths);
  const trendMonths = retentionAvg.map((v, k) => ({ v, k })).filter((x): x is { v: number; k: number } => x.v !== null);
  const split = [{ label: "New", value: captured ? p.newCustomers : p.newOrders, color: "var(--mx-chart-1)" }, { label: "Returning", value: captured ? p.returningCustomers : p.returningOrders, color: "var(--mx-chart-3)" }, { label: "Unknown", value: captured ? p.unknownCustomers : p.unknownOrders, color: "var(--mx-chart-2)" }].filter((s, i) => i < 2 || s.value > 0);
  const unit = captured ? "customers" : "orders";
  const revenueNew = p.netRevenue.new, revenueRet = p.netRevenue.returning;
  const stack = revenueNew.state === "KNOWN" && revenueRet.state === "KNOWN" && revenueNew.amount !== null && revenueRet.amount !== null;

  const groupColumns = (title: string, kind: "channel" | "product"): Column<BreakdownGroup>[] => [
    { key: "l", header: title, render: (g) => (kind === "product" ? <ProductCell productId={g.key} title={g.key === null ? "First product not known" : g.label} sub={g.key === null ? "Some order lines could not be read" : undefined} /> : ["Meta", "TikTok", "Google"].includes(g.label) ? <ChannelChip channel={g.label.toLowerCase()}>{g.label}</ChannelChip> : g.label) },
    { key: "c", header: "New customers", align: "end", render: (g) => g.customers },
    { key: "r", header: "Repeat rate", align: "end", render: (g) => (g.repeatRate === null ? <UnknownValue /> : percent(g.repeatRate)) },
    { key: "v", header: "Revenue per customer", align: "end", render: (g) => describePer(g.revenuePerCustomer, cur) },
    { key: "p", header: "Contribution per customer", align: "end", render: (g) => describePer(g.contributionPerCustomer, cur) },
    { key: "t", header: "Revenue", align: "end", render: (g) => { const s = describeSum(g.revenue, cur); return s.known ? s.text : <span className="mx-unknown" data-value-state="unknown">{s.atLeast ?? <UnknownValue />}</span>; } },
  ];

  const board = d.summary ? customersBoardFromSummary(d.summary, d.cohorts.items, { current: p.range, previous: prev?.range }) : null;
  return (
    <ComparisonShown.Provider value={on}><ComparedPage>
      <ComparisonNote text={note} />
      <section aria-label="Key numbers">
        <div className="mx-kpis4">
          {captured ? (
            <>
              <KpiTile icon={<LineIcon name="userPlus" />} label="New customers" state={{ kind: "number", value: p.newCustomers, source: "shopify" }} hint="First order in this period" delta={prev ? changeText(p.newCustomers, prev.newCustomers, "count", against) ?? undefined : undefined} />
              <KpiTile icon={<LineIcon name="users" />} label="Returning customers" state={{ kind: "number", value: p.returningCustomers, source: "shopify" }} hint="Ordered before this period" delta={prev ? changeText(p.returningCustomers, prev.returningCustomers, "count", against) ?? undefined : undefined} />
              <KpiTile icon={<LineIcon name="repeat" />} label="Repeat rate" state={p.repeatRate === null ? { kind: "unknown" } : { kind: "number", value: p.repeatRate, source: "shopify" }} format={percent} hint="Customers with more than one order" delta={prev ? changeText(p.repeatRate, prev.repeatRate, "points", against) ?? undefined : undefined} />
              <KpiTile icon={<LineIcon name="cart" />} label="Orders per customer" state={p.ordersPerCustomer === null ? { kind: "unknown" } : { kind: "number", value: p.ordersPerCustomer, source: "shopify" }} format={(n) => n.toFixed(2)} />
              <KpiTile icon={<LineIcon name="clock" />} label="Average time to second order" state={p.daysToSecondOrder.average === null ? { kind: "unknown" } : { kind: "number", value: p.daysToSecondOrder.average, source: "shopify" }} format={(n) => `${n.toFixed(1)} days`} hint={p.daysToSecondOrder.customers ? `${p.daysToSecondOrder.customers} customers` : "No second orders in this period"} />
            </>
          ) : (
            <>
              <KpiTile icon={<LineIcon name="userPlus" />} label="New orders" state={{ kind: "number", value: p.newOrders, source: "shopify" }} hint="Customer’s first order" delta={prev ? changeText(p.newOrders, prev.newOrders, "count", against) ?? undefined : undefined} />
              <KpiTile icon={<LineIcon name="users" />} label="Returning orders" state={{ kind: "number", value: p.returningOrders, source: "shopify" }} hint="Customer had ordered before" delta={prev ? changeText(p.returningOrders, prev.returningOrders, "count", against) ?? undefined : undefined} />
              <KpiTile icon={<LineIcon name="help" />} label="Orders Shopify did not classify" state={{ kind: "number", value: p.unknownOrders, source: "shopify" }} hint="New or returning is not known" />
            </>
          )}
          <KpiTile icon={<LineIcon name="money" />} label="Net revenue, new customers" state={sumState(revenueNew, assumed)} format={fmtMoney} hint={partialHint(revenueNew)} />
          <KpiTile icon={<LineIcon name="repeat" />} label="Net revenue, returning customers" state={sumState(revenueRet, assumed)} format={fmtMoney} hint={partialHint(revenueRet)} />
          <KpiTile icon={<LineIcon name="bag" />} label="AOV, new customers" state={p.aov.new === null ? { kind: "unknown" } : aov(p.aov.new)} format={fmtMoney} />
          <KpiTile icon={<LineIcon name="bag" />} label="AOV, returning customers" state={p.aov.returning === null ? { kind: "unknown" } : aov(p.aov.returning)} format={fmtMoney} />
        </div>
      </section>

      {board && captured ? <CustomersBoardView board={board} tables={[]} /> : null}
      {captured && d.segments ? <SegmentsCards segments={d.segments} currency={cur} /> : null}
      {!captured ? (
        <Card title="Customer identity is not collected yet">
          <div className="mx-stack" data-testid="identity-not-captured">
            <p style={{ margin: 0 }}>Repeat rate, cohorts and lifetime value need to know which orders came from the same customer, and Metrico is not collecting that yet. New and returning orders below still work, because Shopify tells us whether each order is the customer’s first.</p>
            <p className="mx-note" style={{ margin: 0 }}>{d.identity.orders} orders in this period, none linked to a customer.</p>
            <WhyMissing why={d.identity.why} />
          </div>
        </Card>
      ) : null}
      {d.identity.state === "PARTIAL" ? (
        <p className="mx-note" role="status" data-testid="identity-partial">Some orders have no customer ({d.identity.guestOrders} of {d.identity.orders}): guest checkouts, or orders from before customer identity was switched on. They are left out of customer numbers.</p>
      ) : null}

      <div className="mx-grid mx-grid-3" data-testid="customers-visuals">
        <Card title={captured ? "New and returning customers" : "New and returning orders"}>
          <GaugeCard ariaLabel={`${unit} in this period: ${split.map((s) => `${s.value} ${s.label.toLowerCase()}`).join(", ")}`} centerValue={String(split.reduce((a, s) => a + s.value, 0))} centerLabel={unit} formatValue={String} items={split.map((s) => ({ key: s.label, label: s.label, value: s.value, share: null, display: String(s.value), color: s.color }))} />
        </Card>
        <Card title="Where the revenue comes from" money>
          {stack ? (
            <StackedBar ariaLabel={`Revenue: new customers ${fmtMoney(revenueNew.amount!)}, returning customers ${fmtMoney(revenueRet.amount!)}`} segments={[{ label: "New customers", value: revenueNew.amount!, color: "var(--mx-chart-1)", display: fmtMoney(revenueNew.amount!) }, { label: "Returning customers", value: revenueRet.amount!, color: "var(--mx-chart-3)", display: fmtMoney(revenueRet.amount!) }]} />
          ) : <p className="mx-note" data-testid="revenue-split-unknown">The revenue split is not available: some orders have no known revenue.</p>}
          <p className="mx-note" style={{ marginBlockStart: "var(--mx-space-3)" }}>{d.basis.revenue}</p>
        </Card>
        <Card title="Repeat rate">
          {captured && p.repeatRate !== null ? (
            <div className="mx-rings"><div className="mx-ring-item"><ScoreRing value={Math.round(p.repeatRate * 100)} label="%" tone="success" size={110} /><span>Customers who ordered more than once</span></div></div>
          ) : <p className="mx-note" data-testid="repeat-unknown">Not known yet. {captured ? "There were no customers in this period." : "It needs customer identity."}</p>}
        </Card>
      </div>

      {captured ? (
        <>
          <Card title="Average retention by month since first order">
            {trendMonths.length >= 1 ? (
              <PerformanceChart
                title="Cohorts"
                dates={trendMonths.map((x) => `M${x.k}`)}
                labels={trendMonths.map((x) => `M${x.k}`)}
                longLabels={trendMonths.map((x) => `Month ${x.k} after the first order`)}
                metrics={[{ key: "retention", label: "Retention", color: "var(--mx-chart-3)", values: trendMonths.map((x) => x.v), format: percent, axis: (n) => `${Math.round(n * 100)}%`, headline: "Share of customers who come back", note: "Averaged over the cohorts that have reached each month" }]}
              />
            ) : <EmptyChart testId="retention-empty" text="Not enough history yet. The graph starts a month after the first orders." />}
          </Card>

          <Card
            title="Monthly cohorts"
            actions={
              <label className="mx-filter-field"><span>Show</span>
                <select aria-label="Cohort measure" value={measure} onChange={(e) => setMeasure(e.target.value as CohortMeasure)}>
                  {(Object.keys(MEASURE_LABEL) as CohortMeasure[]).map((m) => <option key={m} value={m}>{MEASURE_LABEL[m]}</option>)}
                </select>
              </label>
            }
            padded={false}
          >
            <p className="mx-note mx-cohort-note" data-testid="cohort-label">{d.basis.revenue} A dash is a month that has not happened yet, or a value that is not known yet. It is never 0. The current month is still filling (marked *).</p>
            {d.cohorts.items.length === 0 ? <EmptyState title="No cohorts yet" description="A cohort needs customers whose first order Shopify confirmed." /> : (
              <div className="mx-table-wrap">
                <table className="mx-table mx-cohort-table" data-testid="cohort-table">
                  <caption className="mx-visually-hidden">{MEASURE_LABEL[measure]} by first-order month</caption>
                  <thead>
                    <tr>
                      <th scope="col">First order</th>
                      <th scope="col" data-align="end">Customers</th>
                      {Array.from({ length: d.cohorts.maxMonths + 1 }, (_, k) => <th key={k} scope="col" data-align="end">M{k}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {d.cohorts.items.map((row) => (
                      <tr key={row.cohort}>
                        <th scope="row">{monthLabel(row.cohort)}</th>
                        <td data-align="end">{row.customers}</td>
                        {Array.from({ length: d.cohorts.maxMonths + 1 }, (_, k) => {
                          const m = row.months.find((x) => x.month === k);
                          if (!m || !m.reached) return <td key={k} data-align="end" className="mx-cohort-empty" aria-label="Not reached yet" title="Not reached yet">–</td>;
                          const { value } = cohortCell(m, measure);
                          if (value === null) return <td key={k} data-align="end" className="mx-cohort-cell" data-cell="unknown" title="Not known yet: some orders have no known value"><UnknownValue /></td>;
                          return (
                            <td key={k} data-align="end" className="mx-cohort-cell" data-complete={m.complete} title={m.complete ? undefined : "This month is still filling"} style={{ background: `color-mix(in srgb, var(--mx-accent) ${Math.round(cohortHeat(row, m, measure) * 38)}%, transparent)` }}>
                              {measure === "retention" ? percent(value) : money(value, cur)}{m.complete ? "" : "*"}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {d.cohorts.customersLeftOut > 0 ? <p className="mx-note mx-cohort-note">{d.cohorts.customersLeftOut} customers are left out of cohorts because their first order is older than the synced history or Shopify gave no order count.</p> : null}
          </Card>

          <Card title="By first-order channel" padded={false}>
            <DataTable caption="New customers by first-order channel" rows={d.breakdowns.channel.groups} rowKey={(g) => g.key ?? "not-known"} columns={groupColumns("Channel", "channel")} empty={<EmptyState title="No customers to group yet" />} />
            <p className="mx-note mx-cohort-note">Orders without a recorded first visit source are “Not attributed”.{d.breakdowns.channel.otherGroups ? ` ${d.breakdowns.channel.otherGroups} smaller channels are not listed.` : ""}</p>
          </Card>
          <Card title="By first product" padded={false}>
            <DataTable caption="New customers by first product" rows={d.breakdowns.firstProduct.groups} rowKey={(g) => g.key ?? "not-known"} columns={groupColumns("First product", "product")} empty={<EmptyState title="No customers to group yet" />} />
            <p className="mx-note mx-cohort-note">The first product is the largest line of the customer’s first order.{d.breakdowns.firstProduct.otherGroups ? ` ${d.breakdowns.firstProduct.otherGroups} smaller products are not listed.` : ""}</p>
          </Card>
        </>
      ) : (
        // Same sections as the demo store, so the page does not change shape. Each says what it needs, and none shows a made-up number.
        <>
          {["Average retention by month since first order", "Monthly cohorts", "By first-order channel", "By first product"].map((title) => (
            <Card key={title} title={title}>
              {title.startsWith("Average") ? <EmptyChart testId="needs-identity" text="This graph needs to know which orders came from the same customer. Metrico cannot tell that yet." /> : <p className="mx-note" style={{ margin: 0 }} data-testid="needs-identity">Needs customer identity. Metrico cannot tell which orders came from the same customer yet.</p>}
            </Card>
          ))}
        </>
      )}

      <Card title="How these numbers are worked out">
        <div className="mx-stack">
          <p className="mx-note" style={{ margin: 0 }} data-testid="courier-note"><Badge tone="neutral">{d.courier.connected ? "Courier connected" : "No courier"}</Badge> {d.courier.note}</p>
          <ul className="mx-plain">
            <li><strong>New or returning.</strong> {d.basis.newOrReturning}</li>
            <li><strong>Revenue.</strong> {d.basis.revenue}</li>
            <li><strong>Contribution.</strong> {d.basis.contribution}</li>
          </ul>
          {quality.length ? (
            <ul className="mx-plain" data-testid="customers-data-quality" aria-label="Data quality notes">
              {quality.map((q) => <li key={q.code}><Badge tone={q.severity === "WARNING" ? "warning" : "neutral"}>{q.severity === "WARNING" ? "Check" : "Note"}</Badge> {q.message}{q.count ? ` (${q.count})` : ""}</li>)}
            </ul>
          ) : null}
        </div>
      </Card>
    </ComparedPage></ComparisonShown.Provider>
  );
}
