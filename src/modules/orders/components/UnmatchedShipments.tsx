"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { can } from "@/modules/team/roles";
import { formatStoreDate } from "@/shared/lib/store-time";
import { formatMoney } from "@/shared/lib/format";
import { confirmSuggestions, getUnmatchedShipments, refuseSuggestions, type SuggestedOrder, type UnmatchedShipment } from "@/modules/couriers/shipment-link.api";
import { likelyMatches, linkFailureText, shipmentName, suggestionReasons, waitingCount, waitingText } from "@/modules/couriers/shipment-link.model";
import { ShipmentLinkEditor } from "@/modules/couriers/ShipmentLinkEditor";
import { label } from "../order-detail.model";

/* Courier shipments that are not linked to a Shopify order, newest first, with why each is waiting. Metrico links one on its own only when its order
   number or tracking number is exactly one order's. For the rest it may flag an order that looks right, with why; that links nothing and counts nowhere until an
   owner or admin confirms it. Names, phones and streets are never used. */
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
  const [answering, setAnswering] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);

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

  const removed = (ids: string[]) => { setItems((cur) => (cur ?? []).filter((x) => !ids.includes(x.id))); setTotal((t) => (typeof t === "number" ? Math.max(0, t - ids.length) : t)); };

  async function confirm(choices: { shipmentId: string; orderId: string }[], done: string) {
    setAnswering(true); setAnswerError(null); setMessage(null);
    try {
      const answers = (await confirmSuggestions(storeId, choices)).items;
      const linked = answers.filter((a) => a.result === "LINKED").map((a) => a.shipmentId);
      const changed = answers.length - linked.length;
      removed(linked);
      if (linked.length) setMessage(choices.length === 1 ? done : `${linked.length} ${linked.length === 1 ? "shipment" : "shipments"} linked.`);
      if (changed) setAnswerError(`${changed === 1 ? "One shipment" : `${changed} shipments`} changed meanwhile and ${changed === 1 ? "was" : "were"} not linked. Reload the list.`);
    } catch (e) { setAnswerError(linkFailureText(e)); } finally { setAnswering(false); }
  }

  async function refuse(s: UnmatchedShipment, order: SuggestedOrder) {
    setAnswering(true); setAnswerError(null); setMessage(null);
    try {
      const [answer] = (await refuseSuggestions(storeId, [{ shipmentId: s.id, orderId: order.orderId }])).items;
      if (answer?.result !== "REFUSED") { setAnswerError("This shipment changed meanwhile. Reload the list."); return; }
      setItems((cur) => (cur ?? []).map((x) => (x.id === s.id ? { ...x, suggestions: (x.suggestions ?? []).filter((o) => o.orderId !== order.orderId) } : x)));
      setMessage(`${shipmentName(s)}: ${order.orderName} will not be suggested for it again.`);
    } catch (e) { setAnswerError(linkFailureText(e)); } finally { setAnswering(false); }
  }

  const likely = likelyMatches(items ?? []);
  const day = (iso: string) => formatStoreDate(iso, timeZone, { month: "short", day: "numeric", year: "numeric" });

  return (
    <Card title="Shipments waiting for an order">
      <div className="mx-stack" data-testid="unmatched-shipments">
        {message ? <p className="mx-note" role="status" data-testid="unmatched-message">{message}</p> : null}
        {error ? <EmptyState title="Could not load unmatched shipments" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />
          : items === null ? <LoadingState lines={2} compact />
          : items.length === 0 ? <p style={{ margin: 0 }} data-testid="unmatched-none">No courier shipment is waiting for an order.</p> : (
            <>
              {waitingCount(total, items.length) ? <p style={{ margin: 0 }} data-testid="unmatched-total"><strong>{waitingCount(total, items.length)}</strong></p> : null}
              <p className="mx-note" style={{ margin: 0 }}>Metrico links a shipment on its own only when its order number or tracking number is exactly one order&apos;s. When another order looks right, it is flagged here and counts nowhere until someone confirms it. {canManage ? "Confirm it, or link the shipment by hand." : "Only owners and admins can link them."}</p>
              {answerError ? <p className="mx-note" role="alert" data-testid="suggestion-error" style={{ margin: 0 }}>{answerError}</p> : null}
              {canManage && likely.length > 1 ? <div className="mx-row"><Button disabled={answering} onClick={() => void confirm(likely, "")} data-testid="confirm-likely">{`Link all ${likely.length} likely matches`}</Button></div> : null}
              <ul className="mx-finding-list">
                {items.map((s) => (
                  <li key={s.id} data-shipment={s.id} data-waiting={s.waitingBecause}>
                    <div className="mx-finding-head"><button type="button" className="mx-link-button" onClick={() => onOpenShipment(s.id)} data-testid={`unmatched-open-${s.id}`}>{shipmentName(s)}</button> <Badge tone="neutral">{label(s.status)}</Badge>{s.statusOccurredAt ? <span className="mx-note"> since {formatStoreDate(s.statusOccurredAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span> : null}</div>
                    <p className="mx-note" style={{ margin: 0 }}>{s.merchantReference ? `Reference ${s.merchantReference}. ` : "No reference. "}{waitingText(s.waitingBecause)}</p>
                    {s.destinationCity || typeof s.codAmount === "number" || s.createdAtCourier ? <p className="mx-note" style={{ margin: 0 }} data-testid={`unmatched-facts-${s.id}`}>{[s.createdAtCourier ? `Made ${day(s.createdAtCourier)}` : null, s.destinationCity ? `to ${s.destinationCity}` : null, typeof s.codAmount === "number" && s.currencyCode ? `${formatMoney(s.codAmount, s.currencyCode)} to collect` : null].filter(Boolean).join(" · ")}</p> : null}
                    {(s.suggestions ?? []).map((o) => (
                      <div key={o.orderId} className="mx-stack" style={{ gap: 6, marginBlock: 10, borderInlineStart: "3px solid var(--mx-border)", paddingInlineStart: 12 }} data-suggestion={o.orderId} data-strength={o.strength}>
                        <div className="mx-finding-head"><Badge tone={o.strength === "LIKELY" ? "info" : "warning"}>{o.strength === "LIKELY" ? "Likely match" : "Possible match"}</Badge> <strong>{o.orderName}</strong> <span className="mx-note">ordered {day(o.orderedAt)}</span></div>
                        <p className="mx-note" style={{ margin: 0 }}>{suggestionReasons(o.reasons)}</p>
                        {canManage ? <div className="mx-row"><Button disabled={answering} aria-label={`Link ${shipmentName(s)} to ${o.orderName}`} onClick={() => void confirm([{ shipmentId: s.id, orderId: o.orderId }], `${shipmentName(s)}: Linked to ${o.orderName}.`)}>Yes, link it</Button><Button variant="ghost" disabled={answering} aria-label={`${o.orderName} is not the order of ${shipmentName(s)}`} onClick={() => void refuse(s, o)}>Not this order</Button></div> : null}
                      </div>
                    ))}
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
