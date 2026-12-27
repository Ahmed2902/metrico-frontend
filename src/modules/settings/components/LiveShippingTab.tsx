"use client";

import { demoDataOn } from "@/shared/lib/demo-guard";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, KpiTile, LoadingState } from "@/shared/design-system";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import { getShippingSetting, getShippingSummary, type ShippingSetting, type ShippingSummary } from "../shipping-cost.api";
import { SOURCE_HELP, SOURCE_LABEL, costText, count, currentSourceText, usesCourierFees, money, qualityText, unknownReasons } from "../shipping-cost.model";
import { LiveShippingForm } from "./LiveShippingForm";
import { CourierFeeCheck } from "./CourierFeeCheck";

/* Where shipping cost comes from, and what it comes to. With the courier as the source, an order without a reported fee is Unknown, never 0.
   The source can be changed here (owners and admins): the change is dated and orders keep the source they were created under. */
export function LiveShippingTab({ storeId, timeZone, role, currency }: { storeId: string; timeZone: string; role?: string | null; currency?: string | null }) {
  const [message, setMessage] = useState<string | null>(null);
  const [setting, setSetting] = useState<ShippingSetting | null>(null);
  const [summary, setSummary] = useState<ShippingSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setSetting(null); setSummary(null); setError(null);
    Promise.all([getShippingSetting(storeId), getShippingSummary(storeId, 28)])
      .then(([a, b]) => { if (!cancelled) { setSetting(a); setSummary(b); } })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load shipping cost."); });
    return () => { cancelled = true; };
  }, [storeId, attempt]);
  if (error) return <EmptyState title="Could not load shipping cost" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!setting || !summary) return <LoadingState />;
  const cur = summary.currencyCode;
  const canEdit = !demoDataOn() && (role == null || role === "OWNER" || role === "ADMIN");
  const reasons = unknownReasons(summary);
  const since = (d?: string) => (d ? formatStoreDate(d, timeZone, { month: "short", day: "numeric", year: "numeric" }) : null);
  return (
    <div className="mx-stack" data-testid="shipping-live">
      <p className="mx-note" style={{ margin: 0 }}>Real data from your store.</p>
      {message ? <p className="mx-note" role="status" data-testid="shipping-message">{message}</p> : null}
      <Card title="Where shipping cost comes from" money>
        <div className="mx-stack">
          <p style={{ margin: 0 }} data-testid="shipping-source"><strong>{currentSourceText(setting)}</strong>{setting.confirmed || usesCourierFees(setting) ? null : <> <Badge tone="warning">Not confirmed</Badge></>}</p>
          <p className="mx-note" style={{ margin: 0 }}>{SOURCE_HELP[setting.current.source]}</p>
          {usesCourierFees(setting) ? <p className="mx-note" style={{ margin: 0 }} data-testid="shipping-automatic">Bosta&apos;s own fees are used automatically. You can choose another source below.</p> : null}
          {setting.needsSetup ? <p className="mx-note" style={{ margin: 0 }} data-testid="shipping-needs-setup">No source has been chosen yet, so the default applies. Confirm one so shipping profit and loss mean what you expect.</p> : null}
          <LiveShippingForm key={`${setting.current.id ?? setting.current.source}-${attempt}`} storeId={storeId} setting={setting} currency={currency || cur} timeZone={timeZone} today={storeToday(timeZone)} canEdit={canEdit} onSaved={(m) => { setMessage(m); setAttempt((n) => n + 1); }} />
          {setting.history.length ? (
            <details><summary>History</summary>
              <ul className="mx-plain" data-testid="shipping-history">{setting.history.map((h, i) => <li key={h.id ?? i}>{SOURCE_LABEL[h.source]} <span className="mx-note">{since(h.effectiveFrom) ? `from ${since(h.effectiveFrom)}` : ""}{h.effectiveUntil ? ` until ${since(h.effectiveUntil)}` : " · now"}</span></li>)}</ul>
            </details>
          ) : null}
        </div>
      </Card>

      <Card title={`Shipping over the last 28 days`}>
        <div className="mx-stack" data-testid="shipping-summary">
          <p className="mx-note" style={{ margin: 0 }}>{formatStoreDate(summary.range.from, timeZone, { month: "short", day: "numeric" })} to {formatStoreDate(summary.range.to, timeZone, { month: "short", day: "numeric", year: "numeric" })}. {count(summary.orders)} orders{summary.truncated ? " (the newest are counted; there are more)" : ""}.</p>
          <div className="mx-kpis4">
            <KpiTile label="Charged to customers" state={{ kind: "number", value: summary.charged }} format={(n) => money(n, cur)} hint="What customers paid for shipping" />
            <KpiTile label="Shipping cost" state={summary.knownOrders === 0 && summary.unknownOrders > 0 ? { kind: "unknown" } : { kind: "number", value: summary.totalCost ?? summary.knownCost }} format={() => costText(summary)} hint={summary.unknownOrders > 0 ? `${count(summary.knownOrders)} of ${count(summary.orders)} orders have a known cost` : undefined} />
            <KpiTile label="Shipping profit or loss" state={summary.knownOrders === 0 && summary.unknownOrders > 0 ? { kind: "unknown" } : { kind: "number", value: summary.profitLoss }} format={(n) => (summary.unknownOrders > 0 ? `${n < 0 ? "" : "At least "}${money(n, cur)}`.replace("At least −", "−") : money(n, cur))} hint={summary.lossOrders > 0 ? `${count(summary.lossOrders)} orders lost money, ${money(summary.shippingLoss, cur)} in total` : undefined} />
            <KpiTile label="Orders with an Unknown cost" state={{ kind: "number", value: summary.unknownOrders }} hint="Counted separately, never as 0" />
          </div>
          {reasons.length ? (
            <section aria-label="Why a cost is Unknown" data-testid="shipping-unknown">
              <h3 className="mx-section-title" style={{ margin: 0 }}>Why some costs are Unknown</h3>
              <ul className="mx-plain">{reasons.map((r) => <li key={r.code} data-reason={r.code}><strong>{count(r.orders)}</strong> {r.orders === 1 ? "order" : "orders"}: {r.label}</li>)}</ul>
            </section>
          ) : null}
          {summary.dataQuality.length ? (
            <section aria-label="Data quality" data-testid="shipping-quality">
              <h3 className="mx-section-title" style={{ margin: 0 }}>Data quality</h3>
              <ul className="mx-plain">{summary.dataQuality.map((i) => <li key={i.code} data-code={i.code} className="mx-note">{qualityText(i)}{i.code === "COURIER_SHIPMENT_NOT_LINKED" ? <> <Link className="mx-card-link" href="/app/orders?tab=delivery">Open Delivery</Link></> : null}</li>)}</ul>
            </section>
          ) : null}
        </div>
      </Card>

      <CourierFeeCheck storeId={storeId} currency={currency || cur} timeZone={timeZone} canEdit={canEdit} />
    </div>
  );
}
