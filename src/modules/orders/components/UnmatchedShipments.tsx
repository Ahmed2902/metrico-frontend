"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { can } from "@/modules/team/roles";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getUnmatchedShipments, type UnmatchedShipment } from "@/modules/couriers/shipment-link.api";
import { shipmentName, waitingCount, waitingText } from "@/modules/couriers/shipment-link.model";
import { ShipmentLinkEditor } from "@/modules/couriers/ShipmentLinkEditor";
import { label } from "../order-detail.model";

/* Courier shipments that are not linked to a Shopify order, newest first, with why each is waiting. Metrico links one on its own only when its reference
   exactly matches exactly one order. The rest are linked by a person (owner or admin), with a reason that is kept. Nothing is matched on a name, phone or amount. */
export function UnmatchedShipments({ storeId, timeZone, onOpenShipment }: { storeId: string; timeZone: string; onOpenShipment: (id: string) => void }) {
  const { store } = useSession();
  const canManage = can(store?.role, "manageConnections");
  const [items, setItems] = useState<UnmatchedShipment[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [total, setTotal] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [message, setMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setItems(null); setError(null);
    getUnmatchedShipments(storeId)
      .then((p) => { if (!cancelled) { setItems(p.items); setNext(p.nextCursor); setTotal(p.total); } })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load unmatched shipments."); });
    return () => { cancelled = true; };
  }, [storeId, attempt]);

  const loadMore = useCallback(async () => {
    if (!next) return;
    setMore({ busy: true, error: null });
    try { const p = await getUnmatchedShipments(storeId, next); setItems((cur) => [...(cur ?? []), ...p.items.filter((n) => !(cur ?? []).some((c) => c.id === n.id))]); setNext(p.nextCursor); setTotal(p.total ?? total); setMore({ busy: false, error: null }); }
    catch (e) { setMore({ busy: false, error: e instanceof Error ? e.message : "Could not load more." }); }
  }, [storeId, next, total]);

  return (
    <Card title="Shipments waiting for an order">
      <div className="mx-stack" data-testid="unmatched-shipments">
        {message ? <p className="mx-note" role="status" data-testid="unmatched-message">{message}</p> : null}
        {error ? <EmptyState title="Could not load unmatched shipments" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />
          : items === null ? <LoadingState lines={2} compact />
          : items.length === 0 ? <p style={{ margin: 0 }} data-testid="unmatched-none">No courier shipment is waiting for an order.</p> : (
            <>
              {waitingCount(total, items.length) ? <p style={{ margin: 0 }} data-testid="unmatched-total"><strong>{waitingCount(total, items.length)}</strong></p> : null}
              <p className="mx-note" style={{ margin: 0 }}>Metrico links a shipment on its own only when its reference exactly matches one order. {canManage ? "Link the rest here: you say why, and the reason is kept in the shipment's history." : "Only owners and admins can link them."}</p>
              <ul className="mx-finding-list">
                {items.map((s) => (
                  <li key={s.id} data-shipment={s.id} data-waiting={s.waitingBecause}>
                    <div className="mx-finding-head"><button type="button" className="mx-link-button" onClick={() => onOpenShipment(s.id)} data-testid={`unmatched-open-${s.id}`}>{shipmentName(s)}</button> <Badge tone="neutral">{label(s.status)}</Badge>{s.statusOccurredAt ? <span className="mx-note"> since {formatStoreDate(s.statusOccurredAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span> : null}</div>
                    <p className="mx-note" style={{ margin: 0 }}>{s.merchantReference ? `Reference ${s.merchantReference}. ` : "No reference. "}{waitingText(s.waitingBecause)}</p>
                    {canManage ? <ShipmentLinkEditor storeId={storeId} shipmentId={s.id} linked={false} timeZone={timeZone} onChanged={(m) => { setMessage(`${shipmentName(s)}: ${m}`); setItems((cur) => (cur ?? []).filter((x) => x.id !== s.id)); setTotal((t) => (typeof t === "number" ? Math.max(0, t - 1) : t)); }} /> : null}
                  </li>
                ))}
              </ul>
              {next ? <div className="mx-row"><Button onClick={() => void loadMore()} disabled={more.busy}>{more.busy ? "Loading…" : "Show more"}</Button>{more.error ? <span className="mx-note" role="alert">{more.error}</span> : null}</div> : null}
            </>
          )}
      </div>
    </Card>
  );
}
