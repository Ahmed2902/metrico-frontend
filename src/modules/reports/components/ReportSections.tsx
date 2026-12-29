"use client";

import { moneyAllowed } from "@/shared/lib/money-access";
import { MoneyGate } from "@/shared/components/MoneyGate";
import { Badge, BarList, DataTable, UnknownValue } from "@/shared/design-system";
import type { BusinessPerformance } from "@/modules/business-performance/business-performance.api";
import type { CourierOutcomes, DeliveryOverview, GroupOutcome } from "@/modules/orders/delivery.api";
import { FUNNEL_COLOR, FUNNEL_LABEL, FUNNEL_ORDER, LOW_SAMPLE_NOTE, count, days, groupLabel, metricText, money as deliveryMoney, rateText } from "@/modules/orders/delivery.model";
import type { DataQuality } from "../data-quality.api";
import { AREA_LABEL, SEVERITY, countText, moneyText, scoreText } from "../data-quality.model";
import type { Missing, ReportContent } from "../report-snapshots.api";
import { MoneyKept, ReviewSections, hasReview, type ReportMoney } from "./ReviewSections";
import { PendingOrders, RevenueNote } from "@/modules/profit-and-loss/RevenueNote";
import { Result, Statement, ToFix } from "@/modules/profit-and-loss/Statement";
import type { ProfitAndLoss } from "@/modules/profit-and-loss/profit-and-loss.api";
import { closedDay, ordersText as countedText } from "@/modules/profit-and-loss/profit-and-loss.model";
import "@/modules/profit-and-loss/profit-and-loss.css";
import { isSheet } from "../sheet.model";
import { SheetSection } from "./SheetSection";
import { KvTable, ScoreBar, Tile, Tiles } from "./report-layout";
import { SEVERITY_TEXT, sectionLabel, sectionStatus } from "../report-snapshots.model";

const unknown = (why?: string | null) => <UnknownValue title={why ?? undefined} />;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const n0 = (v: unknown) => { const x = num(v); return x === null ? unknown() : count(x); };

/** A breakdown's rows with the note when the server left small groups out for privacy. */
const Suppressed = ({ n }: { n: unknown }) => (typeof n === "number" && n > 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="suppressed-rows">{n} small {n === 1 ? "group is" : "groups are"} hidden for privacy.</p> : null);

/** A Viewer gets null for these: the reason is their role, and not that the report has no such part. */
const MONEY_SECTIONS = ["adsReport", "stockReport", "productReport", "customerReport", "monthCosts", "owedMoney"];

/* The sections of a stored report, as numbers in words. Used by the report panel and by the public page, so a shared report reads the same. A section that
   is not in the snapshot is "Not included: <reason>"; a missing number is Unknown. Nothing here is recomputed: it is what was stored. */
export function ReportSections({ content, missing, links = true }: { content: ReportContent; missing: Pick<Missing, "section" | "reason" | "severity">[]; /** Off on a public link: no paths into the app. */ links?: boolean }) {
  if (hasReview(content)) return <ReviewSections review={content.review} links={links} />;
  const raw = content as Record<string, unknown>, status = sectionStatus(raw, missing);
  return (
    <div className="mx-stack" data-testid="report-sections">
      {status.map((s) => (
        <section key={s.name} aria-label={sectionLabel(s.name)} data-testid={`section-${s.name}`} data-present={s.present} className="mx-rep-section">
          <h3 className="mx-section-title">{isSheet(raw[s.name]) ? (raw[s.name] as { title: string }).title : sectionLabel(s.name)}</h3>
          {MONEY_SECTIONS.includes(s.name) && raw[s.name] === null && !moneyAllowed() ? <MoneyGate title={sectionLabel(s.name)} what="This part of the report."><span /></MoneyGate>
            : isSheet(raw[s.name]) ? <SheetSection sheet={raw[s.name] as never} />
            : s.name === "commerce" && !s.present && !moneyAllowed() ? <MoneyGate title="Orders placed" what="The orders of the period and what customers pay for them."><span /></MoneyGate>
            : !s.present ? <p style={{ margin: 0 }} data-testid={`not-included-${s.name}`}><Badge tone="warning">Not included</Badge> {s.reason ?? "This section is not in the report."} <span className="mx-note">It is not shown as 0.</span></p>
            : s.name === "money" ? <MoneyGate title="What you kept" what="Sales, costs and net profit of the period."><MoneyKept data={content.money as ReportMoney} /></MoneyGate>
            : s.name === "commerce" ? <MoneyGate title="Orders placed" what="The orders of the period and what customers pay for them."><Commerce data={content.commerce as BusinessPerformance} /></MoneyGate>
            : s.name === "fulfilment" ? <Fulfilment data={content.fulfilment as DeliveryOverview["shopify"]} />
            : s.name === "profitAndLoss" ? <MoneyGate title="Profit and loss" what="Sales, costs and net profit of the month."><Pnl data={content.profitAndLoss as ProfitAndLoss} links={links} /></MoneyGate>
            : s.name === "courierOutcomes" ? <Courier data={content.courierOutcomes as DeliveryOverview["courier"]} />
            : s.name === "dataQuality" ? <Quality data={content.dataQuality as DataQuality} />
            : <p className="mx-note" style={{ margin: 0 }}>This section has no view in this version of the app.</p>}
          {s.present && missing.some((m) => m.section === s.name && m.severity === "DISCLOSED") ? <p className="mx-note" style={{ margin: 0 }}><Badge tone="info">{SEVERITY_TEXT.DISCLOSED}</Badge> {missing.find((m) => m.section === s.name && m.severity === "DISCLOSED")!.reason}</p> : null}
        </section>
      ))}
    </div>
  );
}

function Pnl({ data, links }: { data: ProfitAndLoss; links: boolean }) {
  if (!Array.isArray(data?.lines)) return <p className="mx-note" style={{ margin: 0 }}>This section has no view in this version of the app.</p>;
  return (
    <div className="mx-stack mx-pl" data-testid="pnl-section">
      {data.closing ? <p className="mx-note" style={{ margin: 0 }}>These are the figures the month was closed with on {closedDay(data.closing.closedAt, data.timezone)}, version {data.closing.version}.</p> : null}
      <Result p={data} />
      <ToFix p={data} links={links} />
      <div className="mx-table-wrap mx-pl-wrap"><Statement p={data} links={links} /></div>
      <RevenueNote revenue={data.revenue} />
      <PendingOrders revenue={data.revenue} currency={data.currency} />
      {data.orders ? <p className="mx-note" style={{ margin: 0 }}>{countedText(data.orders)}</p> : null}
    </div>
  );
}

/** Where the orders of the period stand, in the words of the email and the PDF (backend section-view.ts). */
const ORDER_STATES = [["DELIVERED", "Delivered"], ["ASSUMED", "Counted when placed"], ["PENDING_UNVERIFIED", "Still on the way"], ["EXCLUDED", "Cancelled or came back"], ["UNKNOWN", "Not known"]] as const;
const ordersText = (n: number) => `${count(n)} ${n === 1 ? "order" : "orders"}`;
/** What customers pay has shipping and tax in it, so it is not called sales: those stand under "What you kept". */
function Commerce({ data }: { data: BusinessPerformance }) {
  const cur = data.currency ?? "";
  const fmt = (n: number) => `${cur} ${n.toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`.trim();
  const byState = (data.revenue?.byState ?? {}) as Partial<Record<string, { orders: number; amount: number | null; unknownAmountOrders?: number }>>;
  const states = ORDER_STATES.flatMap(([key, label]) => { const s = byState[key]; return s?.orders ? [{ key, label, ...s }] : []; });
  const onlyPlaced = states.every((s) => s.key === "ASSUMED"), otherCurrency = num(data.orders?.otherCurrency) ?? 0, tests = num(data.orders?.excludedTest) ?? 0;
  const paid = (s: (typeof states)[number]) => (s.amount === null || s.unknownAmountOrders ? unknown("Some of these orders have no amount") : fmt(s.amount));
  return (
    <div className="mx-stack" data-testid="commerce-section">
      <Tiles>
        <Tile label="Orders">{n0(data.orders?.total)}</Tile>
        {states.map((s) => <Tile key={s.key} label={onlyPlaced ? "What customers pay for them" : s.label} hint={onlyPlaced ? undefined : ordersText(s.orders)}>{paid(s)}</Tile>)}
      </Tiles>
      {states.length ? <p className="mx-note" style={{ margin: 0 }}>Amounts are what customers pay, shipping and tax included.</p> : null}
      {otherCurrency ? <p className="mx-note" style={{ margin: 0 }}>{ordersText(otherCurrency)} in another currency {otherCurrency === 1 ? "is" : "are"} not in the amounts.</p> : null}
      {tests ? <p className="mx-note" style={{ margin: 0 }}>{tests === 1 ? "1 test order is" : `${count(tests)} test orders are`} left out.</p> : null}
    </div>
  );
}

function Fulfilment({ data }: { data: DeliveryOverview["shopify"] }) {
  const tf = data.timeToFulfil ? metricText(data.timeToFulfil, days) : null;
  return (
    <div className="mx-stack" data-testid="fulfilment-section">
      <Tiles>
        <Tile label="Orders">{n0(data.orders)}</Tile>
        <Tile label="Fulfilled">{n0(data.fulfilled)}</Tile>
        <Tile label="Not fulfilled yet">{n0(data.unfulfilled)}</Tile>
        <Tile label="Cancelled">{n0(data.cancelled)}</Tile>
        <Tile label="Refunded in full">{n0(data.refunded)}</Tile>
        <Tile label="Time to fulfil">{tf?.known ? tf.text : unknown(tf?.note)}</Tile>
      </Tiles>
      <KvTable caption="More fulfilment counts" rows={[{ label: "Partly fulfilled", value: n0(data.partiallyFulfilled) }, { label: "Refunded in part", value: n0(data.partiallyRefunded) }]} />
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
        { key: "d", header: "Delivered", align: "end", render: (g) => { const r = g.deliveryRate ? rateText(g.deliveryRate) : null; return r?.known ? r.text : unknown("No order here has a final outcome yet"); } },
        { key: "r", header: "Came back", align: "end", render: (g) => { const r = g.returnToOriginRate ? rateText(g.returnToOriginRate) : null; return r?.known ? r.text : unknown("No order here has a final outcome yet"); } },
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
      <Tiles>
        <Tile label="Delivered and kept" hint={dr?.known ? dr.note : undefined}>{dr?.known ? dr.text : unknown(dr?.note)}</Tile>
        <Tile label="Came back undelivered" hint={rr?.known ? rr.note : undefined}>{rr?.known ? rr.text : unknown(rr?.note)}</Tile>
        <Tile label="Average delivery time" hint={ad?.known ? ad.note : undefined}>{ad?.known ? ad.text : unknown(ad?.note)}</Tile>
      </Tiles>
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
      {Array.isArray(data.areas) ? (
        <div className="mx-stack" aria-label="Areas" style={{ gap: "var(--mx-space-2)" }}>
          {data.areas.map((a) => a.state === "UNAVAILABLE" || typeof a.score !== "number"
            ? <div key={a.area} className="mx-rep-score" data-testid="score-unknown"><span>{AREA_LABEL[a.area] ?? a.area}</span><span><Badge tone="warning">Could not check</Badge> <span className="mx-note">{a.reason}</span></span><span /></div>
            : <ScoreBar key={a.area} label={AREA_LABEL[a.area] ?? a.area} score={a.score} />)}
        </div>
      ) : null}
      {Array.isArray(data.items) && data.items.length ? <ul className="mx-plain" aria-label="Items">{data.items.map((i) => <li key={i.id}><Badge tone={SEVERITY[i.severity]?.tone ?? "neutral"}>{SEVERITY[i.severity]?.label ?? i.severity}</Badge> <strong>{i.title}</strong> <span className="mx-note">{i.message}{countText(i) ? ` · ${countText(i)}` : ""} · money affected {i.moneyAffected ? moneyText(i.moneyAffected) : <UnknownValue />}</span></li>)}</ul> : <p className="mx-note" style={{ margin: 0 }}>Nothing was flagged.</p>}
    </div>
  );
}
