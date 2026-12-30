"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getCourierHealth, type CourierHealth } from "../courier-health.api";
import { TONE, countText, isOrderLink, itemMessage, itemTitle, statusWords } from "../courier-health.model";

/* Where Shopify and the courier disagree. With no courier connected there is nothing to compare, so this says so instead of showing a healthy badge. */
export function LiveCourierQuality({ storeId, timeZone, onOpenOrder, onOpenShipment }: { storeId: string; timeZone: string; onOpenOrder: (id: string) => void; onOpenShipment: (id: string) => void }) {
  const [data, setData] = useState<CourierHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getCourierHealth(storeId).then((d) => { if (!cancelled) setData(d); }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load courier data quality."); });
    return () => { cancelled = true; };
  }, [storeId, attempt]);

  return (
    <Card title="Courier data quality">
      <div className="mx-stack" data-testid="courier-quality-live">
        {error ? <EmptyState title="Could not load courier data quality" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <LoadingState /> : !data.courierConnected ? (
          <div className="mx-stack" data-testid="courier-quality-none">
            <p style={{ margin: 0 }}><strong>No courier is connected.</strong> {data.note}</p>
            <div><Link className="mx-button mx-button-primary" href="/app/integrations">Connect a courier</Link></div>
          </div>
        ) : (
          <>
            <p className="mx-note" style={{ margin: 0 }} data-testid="courier-quality-coverage">Checked {formatStoreDate(data.checkedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. {data.coverage.note} {data.coverage.ordersChecked.toLocaleString("en-US")} orders and {data.coverage.shipmentsChecked.toLocaleString("en-US")} shipments were looked at, from {formatStoreDate(data.coverage.ordersFrom, timeZone, { month: "short", day: "numeric", year: "numeric" })}.{data.coverage.mayBeIncomplete ? " There may be more than were read." : ""}</p>
            {data.items.length === 0 ? <p style={{ margin: 0 }} data-testid="courier-quality-clear">Nothing disagrees between Shopify and your courier in what was checked.</p> : data.items.map((i) => (
              <section key={i.code} aria-label={itemTitle(i)} data-testid={`health-${i.code}`} data-severity={i.severity} className="mx-stack">
                <h3 className="mx-section-title" style={{ margin: 0 }}><Badge tone={TONE[i.severity]}>{i.severity === "WARNING" ? "Check this" : "For your information"}</Badge> {itemTitle(i)} <span className="mx-note">{countText(i)}</span></h3>
                <p className="mx-note" style={{ margin: 0 }}>{itemMessage(i)}</p>
                {i.links.length ? (
                  <ul className="mx-plain">
                    {i.links.map((l) => (
                      <li key={`${l.type}-${l.id}`}>
                        <button type="button" className="mx-link-button" onClick={() => (isOrderLink(l) ? onOpenOrder(l.id) : onOpenShipment(l.id))} data-testid={`health-link-${l.id}`}>{l.label}</button> <Badge tone="neutral">{isOrderLink(l) ? "Order" : "Shipment"}</Badge> <span className="mx-note">{statusWords(l.detail)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {i.truncated ? <p className="mx-note" style={{ margin: 0 }}>Only the first {i.links.length} are listed.</p> : null}
              </section>
            ))}
          </>
        )}
      </div>
    </Card>
  );
}
