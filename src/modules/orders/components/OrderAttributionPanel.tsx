"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/shared/design-system";
import { BillingFeatureGate } from "@/modules/billing/components/BillingFeatureGate";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getOrderAttribution, isOrderNotFound, isPlanBlocked, type AttributionVersion, type OrderAttribution } from "../order-attribution.api";
import { REASON_LABEL, STATE_EXPLAIN, creditLine, isSuperseded, isWinner, touchLine } from "../order-attribution.model";

/* "Why was this order attributed?" First-party evidence from the Metrico Pixel. Platform-reported conversions are a different
   number and are not shown here. An order with no linked visit is "not recorded", never "direct". */

export function OrderAttributionPanel({ storeId, orderId, timeZone }: { storeId: string; orderId: string; timeZone: string }) {
  return (
    <BillingFeatureGate feature="VISITOR_JOURNEYS">
      <Inner storeId={storeId} orderId={orderId} timeZone={timeZone} />
    </BillingFeatureGate>
  );
}

function Inner({ storeId, orderId, timeZone }: { storeId: string; orderId: string; timeZone: string }) {
  const [data, setData] = useState<OrderAttribution | null>(null);
  const [error, setError] = useState<{ message: string; kind: "plan" | "missing" | "other" } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getOrderAttribution(storeId, orderId)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError({ message: e instanceof Error ? e.message : "Could not load the attribution evidence.", kind: isPlanBlocked(e) ? "plan" : isOrderNotFound(e) ? "missing" : "other" }); });
    return () => { cancelled = true; };
  }, [storeId, orderId, attempt]);

  if (error?.kind === "plan") return <EmptyState title="Attribution evidence is a Pro feature" description="It lists a visitor's earlier visits, so it is part of Pro." action={<Link className="mx-card-link" href="/app/billing">Manage plan in Shopify</Link>} />;
  if (error?.kind === "missing") return <EmptyState title="This order was not found" description="It may belong to another store, or it may not have synced yet." />;
  if (error) return <EmptyState title="Could not load the attribution evidence" description={error.message} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!data) return <EmptyState title="Loading…" />;

  if (data.state === "NOT_RECORDED" || !data.current) {
    return (
      <div className="mx-stack" data-testid="attribution-panel" data-state="NOT_RECORDED">
        <Card title="Why was this order attributed?">
          <div className="mx-stack">
            <strong data-testid="attribution-headline">Not recorded</strong>
            <p style={{ margin: 0 }}>No attribution evidence has been recorded for this order yet. It needs a storefront session linked to the order. This does not mean the order was direct.</p>
            <p className="mx-note" style={{ margin: 0 }}>{data.providerReported.note}</p>
          </div>
        </Card>
      </div>
    );
  }

  const earlier = data.versions.filter((v) => v.version !== data.current!.version);
  return (
    <div className="mx-stack" data-testid="attribution-panel" data-state="RECORDED">
      <Card title="Why was this order attributed?">
        <div className="mx-stack">
          <p style={{ margin: 0 }}><Badge tone="info">First-party · Metrico Pixel</Badge></p>
          <strong data-testid="attribution-headline">{creditLine(data.current)}</strong>
          <p style={{ margin: 0 }}>{STATE_EXPLAIN[data.current.state]}</p>
          <p className="mx-note" style={{ margin: 0 }}>Model: last non-direct touch within {data.current.lookbackDays} days before the order.</p>
          {data.current.reason !== "INITIAL" ? <p className="mx-note" role="status" data-testid="attribution-reason" style={{ margin: 0 }}>{REASON_LABEL[data.current.reason]}.</p> : null}
        </div>
      </Card>
      <VersionTouches v={data.current} timeZone={timeZone} title={`Visits in the ${data.current.lookbackDays} days before the order`} />
      <Card title="Platform-reported numbers are separate">
        <p className="mx-note" style={{ margin: 0 }} data-testid="provider-note">{data.providerReported.note}</p>
      </Card>
      {earlier.length ? (
        <Card title="Earlier versions" padded={false}>
          <ul className="mx-finding-list" data-testid="attribution-versions">
            {earlier.map((v) => (
              <li key={v.version} data-version={v.version} data-superseded={isSuperseded(v)}>
                <details>
                  <summary><strong>Version {v.version}</strong> · {creditLine(v)} <span className="mx-note">{REASON_LABEL[v.reason]} · {formatStoreDate(v.computedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}{v.supersededAt ? `, replaced ${formatStoreDate(v.supersededAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}</span></summary>
                  <VersionTouches v={v} timeZone={timeZone} title="Visits it saw" bare />
                </details>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {data.notes.length ? <ul className="mx-plain">{data.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul> : null}
    </div>
  );
}

function VersionTouches({ v, timeZone, title, bare = false }: { v: AttributionVersion; timeZone: string; title: string; bare?: boolean }) {
  const body = v.touches.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>{STATE_EXPLAIN.NO_TOUCHES}</p> : (
    <ol className="mx-timeline" data-testid={`touches-v${v.version}`}>
      {v.touches.map((t, i) => (
        <li key={`${t.sessionId}-${t.ordinal}`} data-winner={isWinner(v, i)}>
          <strong>{touchLine(t)}</strong> <span className="mx-note">{formatStoreDate(t.eventAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
          {isWinner(v, i) ? <> <Badge tone="success">Credited</Badge></> : null}
          {t.paid === true ? <> <Badge tone="neutral">Paid</Badge></> : null}
          {t.adExternalId || t.campaignExternalId ? <span className="mx-note"> · {[t.campaignExternalId && `campaign ${t.campaignExternalId}`, t.adGroupExternalId && `ad group ${t.adGroupExternalId}`, t.adExternalId && `ad ${t.adExternalId}`].filter(Boolean).join(", ")}</span> : null}
        </li>
      ))}
    </ol>
  );
  return bare ? body : <Card title={title}>{body}</Card>;
}

