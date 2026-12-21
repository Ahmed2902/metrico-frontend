"use client";

import { moneyAllowed } from "@/shared/lib/money-access";
import { MoneyGate } from "@/shared/components/MoneyGate";
import { Badge, BarList, DataTable, KpiTile } from "@/shared/design-system";
import type { BusinessPerformance } from "@/modules/business-performance/business-performance.api";
import { dataQualityNotes, readExpected, stateRows, unknownCaveat } from "@/modules/business-performance/business-performance.model";
import type { CourierOutcomes, DeliveryOverview, GroupOutcome } from "@/modules/orders/delivery.api";
import { FUNNEL_COLOR, FUNNEL_LABEL, FUNNEL_ORDER, LOW_SAMPLE_NOTE, count, days, groupLabel, metricText, money as deliveryMoney, rateText } from "@/modules/orders/delivery.model";
import type { DataQuality } from "../data-quality.api";
import { AREA_LABEL, SEVERITY, countText, moneyText, scoreText } from "../data-quality.model";
import type { Missing, ReportContent } from "../report-snapshots.api";
import { ReviewSections, hasReview } from "./ReviewSections";
import { SEVERITY_TEXT, sectionLabel, sectionStatus } from "../report-snapshots.model";

const unknown = (why?: string | null) => <span className="mx-unknown" data-value-state="unknown" title={why ?? undefined}>Unknown</span>;
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div><dt>{label}</dt><dd>{children}</dd></div>;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const n0 = (v: unknown) => { const x = num(v); return x === null ? unknown() : count(x); };

/** A breakdown's rows with the note when the server left small groups out for privacy. */
const Suppressed = ({ n }: { n: unknown }) => (typeof n === "number" && n > 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="suppressed-rows">{n} small {n === 1 ? "group is" : "groups are"} hidden for privacy.</p> : null);

/* The sections of a stored report, as numbers in words. Used by the report panel and by the public page, so a shared report reads the same. A section that
   is not in the snapshot is "Not included: <reason>"; a missing number is Unknown. Nothing here is recomputed: it is what was stored. */
export function ReportSections({ content, missing }: { content: ReportContent; missing: Pick<Missing, "section" | "reason" | "severity">[] }) {
  if (hasReview(content)) return <ReviewSections review={content.review} />;
  const status = sectionStatus(content as Record<string, unknown>, missing);
  return (
    <div className="mx-stack" data-testid="report-sections">
      {status.map((s) => (
        <section key={s.name} aria-label={sectionLabel(s.name)} data-testid={`section-${s.name}`} data-present={s.present}>
          <h3 className="mx-section-title">{sectionLabel(s.name)}</h3>
          {s.name === "commerce" && !s.present && !moneyAllowed() ? <MoneyGate title="Money" what="Revenue, orders and the revenue by state for the period."><span /></MoneyGate>
            : !s.present ? <p style={{ margin: 0 }} data-testid={`not-included-${s.name}`}><Badge tone="warning">Not included</Badge> {s.reason ?? "This section is not in the report."} <span className="mx-note">It is not shown as 0.</span></p>
            : s.name === "commerce" ? <MoneyGate title="Money" what="Revenue, orders and the revenue by state for the period."><Commerce data={content.commerce as BusinessPerformance} /></MoneyGate>
            : s.name === "fulfilment" ? <Fulfilment data={content.fulfilment as DeliveryOverview["shopify"]} />
            : s.name === "courierOutcomes" ? <Courier data={content.courierOutcomes as DeliveryOverview["courier"]} />
            : s.name === "dataQuality" ? <Quality data={content.dataQuality as DataQuality} />
            : <p className="mx-note" style={{ margin: 0 }}>This section has no view in this version of the app.</p>}
          {s.present && missing.some((m) => m.section === s.name && m.severity === "DISCLOSED") ? <p className="mx-note" style={{ margin: 0 }}><Badge tone="info">{SEVERITY_TEXT.DISCLOSED}</Badge> {missing.find((m) => m.section === s.name && m.severity === "DISCLOSED")!.reason}</p> : null}
        </section>
      ))}
    </div>
  );
}

function Commerce({ data }: { data: BusinessPerformance }) {
  const cur = data.currency ?? "";
  const fmt = (n: number) => `${cur} ${n.toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`.trim();
  const expected = data.revenue?.expected ? readExpected(data.revenue.expected, fmt) : null;
  const rows = data.revenue?.byState ? stateRows(data, fmt) : [];
  const notes = data.orders && data.revenue?.byState ? dataQualityNotes(data) : [];
  return (
    <div className="mx-stack" data-testid="commerce-section">
      <div className="mx-grid">
        <KpiTile label="Orders" state={num(data.orders?.total) === null ? { kind: "unknown" } : { kind: "number", value: data.orders.total }} />
        <KpiTile label="Expected revenue" state={expected === null || !expected.known ? { kind: "unknown" } : { kind: "number", value: data.revenue.expected.amount }} format={fmt} hint={expected?.unknownOrders ? unknownCaveat(expected.unknownOrders) ?? undefined : undefined} />
      </div>
      <dl className="mx-finding-meta">
        <Row label="Orders counted as demand">{n0(data.orders?.demandEligible)}</Row>
        <Row label="Orders that could not be classified">{n0(data.orders?.demandUnknown)}</Row>
        <Row label="Test orders left out">{n0(data.orders?.excludedTest)}</Row>
        <Row label="Orders in another currency (left out)">{n0(data.orders?.otherCurrency)}</Row>
      </dl>
      {rows.length ? <ul className="mx-plain" aria-label="Revenue by state">{rows.map((r) => <li key={r.state}><strong>{r.label}</strong>: {r.money.known ? r.money.text : unknown(r.help)} <span className="mx-note">· {r.orders} {r.orders === 1 ? "order" : "orders"} · {r.help}{r.money.unknownOrders ? ` ${unknownCaveat(r.money.unknownOrders)}` : ""}</span></li>)}</ul> : null}
      {notes.length ? <ul className="mx-plain" aria-label="About these numbers">{notes.map((x) => <li key={x.id} className="mx-note">{x.text}</li>)}</ul> : null}
    </div>
  );
}

function Fulfilment({ data }: { data: DeliveryOverview["shopify"] }) {
  const tf = data.timeToFulfil ? metricText(data.timeToFulfil, days) : null;
  return (
    <div className="mx-stack" data-testid="fulfilment-section">
      <dl className="mx-finding-meta">
        <Row label="Orders">{n0(data.orders)}</Row>
        <Row label="Fulfilled">{n0(data.fulfilled)}</Row>
        <Row label="Partly fulfilled">{n0(data.partiallyFulfilled)}</Row>
        <Row label="Not fulfilled yet">{n0(data.unfulfilled)}</Row>
        <Row label="Cancelled">{n0(data.cancelled)}</Row>
        <Row label="Refunded">{n0(data.refunded)}</Row>
        <Row label="Partly refunded">{n0(data.partiallyRefunded)}</Row>
        <Row label="Time to fulfil">{tf?.known ? tf.text : unknown(tf?.note)}</Row>
      </dl>
      {tf && !tf.known && tf.note ? <p className="mx-note" style={{ margin: 0 }}>{tf.note}</p> : null}
    </div>
  );
}

function Group({ rows, title, suppressed }: { rows: GroupOutcome[]; title: string; suppressed: unknown }) {
  return (
    <div className="mx-stack">
      <DataTable caption={`Delivery by ${title.toLowerCase()}`} rows={rows} rowKey={(g) => g.key} columns={[
        { key: "l", header: title, render: (g) => <span>{groupLabel(g)}{g.lowSample ? <span className="mx-note" style={{ display: "block" }}>{LOW_SAMPLE_NOTE}</span> : null}</span> },
        { key: "o", header: "Orders", align: "end", render: (g) => count(g.orders) },
        { key: "d", header: "Delivery rate", align: "end", render: (g) => { const r = g.deliveryRate ? rateText(g.deliveryRate) : null; return r?.known ? r.text : unknown("No order here has a final outcome yet"); } },
        { key: "r", header: "Return rate", align: "end", render: (g) => { const r = g.returnToOriginRate ? rateText(g.returnToOriginRate) : null; return r?.known ? r.text : unknown("No order here has a final outcome yet"); } },
      ]} />
      <Suppressed n={suppressed} />
    </div>
  );
}

function Courier({ data }: { data: DeliveryOverview["courier"] }) {
  const o = data.outcomes as (CourierOutcomes & Record<string, unknown>) | null;
  const dr = data.deliveryRate ? metricText(data.deliveryRate, (n) => `${(n * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`) : null;
  const rr = data.returnToOriginRate ? metricText(data.returnToOriginRate, (n) => `${(n * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`) : null;
  const ad = data.averageDeliveryDays ? metricText(data.averageDeliveryDays, days) : null;
  return (
    <div className="mx-stack" data-testid="courier-section">
      <dl className="mx-finding-meta">
        <Row label="Delivery rate">{dr?.known ? <>{dr.text} <span className="mx-note">{dr.note}</span></> : unknown(dr?.note)}</Row>
        <Row label="Returned to you">{rr?.known ? <>{rr.text} <span className="mx-note">{rr.note}</span></> : unknown(rr?.note)}</Row>
        <Row label="Average delivery time">{ad?.known ? <>{ad.text} <span className="mx-note">{ad.note}</span></> : unknown(ad?.note)}</Row>
      </dl>
      {!dr?.known && dr?.note ? <p className="mx-note" style={{ margin: 0 }}>{dr.note}</p> : null}
      {o ? (
        <>
          {o.funnel ? <BarList ariaLabel="Orders by delivery outcome" items={FUNNEL_ORDER.map((k) => ({ key: k, label: FUNNEL_LABEL[k], value: o.funnel[k] ?? 0, display: count(o.funnel[k] ?? 0), color: FUNNEL_COLOR[k] }))} /> : null}
          {o.cashAtRisk ? (
            <p style={{ margin: 0 }} data-testid="cash-at-risk">Cash on delivery at risk: {o.cashAtRisk.byCurrency?.length ? o.cashAtRisk.byCurrency.map((x) => deliveryMoney(x.amount, x.currencyCode)).join(" · ") : unknown("No cash amount is known for shipments still on their way")}{o.cashAtRisk.shipmentsWithoutAmount ? <span className="mx-note"> · {o.cashAtRisk.shipmentsWithoutAmount} shipments have no amount</span> : null}</p>
          ) : null}
          {Array.isArray(o.byRegion) ? <Group rows={o.byRegion} title="Region" suppressed={o.byRegionSuppressedRows} /> : null}
          {Array.isArray(o.byProduct) ? <Group rows={o.byProduct} title="Product" suppressed={o.byProductSuppressedRows} /> : null}
        </>
      ) : <p className="mx-note" style={{ margin: 0 }}>No courier outcomes were stored: no courier was connected for this period.</p>}
    </div>
  );
}

function Quality({ data }: { data: DataQuality }) {
  return (
    <div className="mx-stack" data-testid="quality-section">
      <p style={{ margin: 0 }}><strong>Trust score: {scoreText(data.overallScore ?? null)}</strong> {data.counts ? <span className="mx-note">{data.counts.critical} critical · {data.counts.warning} need attention · {data.counts.info} for information</span> : null}</p>
      {Array.isArray(data.areas) ? <ul className="mx-plain" aria-label="Areas">{data.areas.map((a) => <li key={a.area}><strong>{AREA_LABEL[a.area] ?? a.area}</strong>: {a.state === "UNAVAILABLE" ? <><Badge tone="warning">Could not check</Badge> <span className="mx-note">{a.reason}</span></> : scoreText(a.score)}</li>)}</ul> : null}
      {Array.isArray(data.items) && data.items.length ? <ul className="mx-plain" aria-label="Items">{data.items.map((i) => <li key={i.id}><Badge tone={SEVERITY[i.severity]?.tone ?? "neutral"}>{SEVERITY[i.severity]?.label ?? i.severity}</Badge> <strong>{i.title}</strong> <span className="mx-note">{i.message}{countText(i) ? ` · ${countText(i)}` : ""} · money affected {i.moneyAffected ? moneyText(i.moneyAffected) : "Unknown"}</span></li>)}</ul> : <p className="mx-note" style={{ margin: 0 }}>Nothing was flagged.</p>}
    </div>
  );
}
