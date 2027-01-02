"use client";

import { useEffect, useState } from "react";
import { Badge, Button, DataTable, EmptyState, LoadingState, UnknownValue, figure } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import { useSession } from "@/modules/session/SessionProvider";
import { can } from "@/modules/team/roles";
import { ShipmentLinkEditor } from "@/modules/couriers/ShipmentLinkEditor";
import { getShipmentLinks, type LinkHistoryItem } from "@/modules/couriers/shipment-link.api";
import { actorText } from "@/modules/couriers/shipment-link.model";
import { getShipmentDetail, type ShipmentDetail } from "../order-detail.api";
import { label, money } from "../order-detail.model";

const unknown = (why: string | null) => <UnknownValue title={why ?? undefined} />;
const Row = ({ label: l, children }: { label: string; children: React.ReactNode }) => <div><dt>{l}</dt><dd>{children}</dd></div>;

/* Everything Metrico knows about one courier shipment: what the courier reported (a missing fee or cash amount is Unknown with its reason, never 0),
   the order it is linked to, its status history and who linked it. No receiver details are stored. */
export function LiveShipmentPanel({ storeId, shipmentId, timeZone, onOpenOrder, onOpenShipment }: { storeId: string; shipmentId: string; timeZone: string; onOpenOrder: (id: string) => void; onOpenShipment: (id: string) => void }) {
  const [d, setD] = useState<ShipmentDetail | null>(null);
  const [error, setError] = useState<{ message: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [named, setNamed] = useState<LinkHistoryItem[] | null>(null);
  const { store } = useSession();
  const canManage = can(store?.role, "manageConnections");
  useEffect(() => {
    let cancelled = false;
    setD(null); setError(null); setNamed(null);
    // The detail names nobody; the link history does. If it cannot be read the detail's own rows are used, with no name.
    getShipmentLinks(storeId, shipmentId).then((r) => { if (!cancelled) setNamed(r.items); }).catch(() => { /* the detail's history stands */ });
    getShipmentDetail(storeId, shipmentId)
      .then((r) => { if (!cancelled) setD(r); })
      .catch((e: unknown) => { if (!cancelled) setError({ message: e instanceof Error ? e.message : "Could not load this shipment.", missing: typeof e === "object" && e !== null && (e as { status?: number }).status === 404 }); });
    return () => { cancelled = true; };
  }, [storeId, shipmentId, attempt]);
  if (error) return error.missing ? <EmptyState title="This shipment was not found" description="It may belong to another store." /> : <EmptyState title="Could not load this shipment" description={error.message} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!d) return <LoadingState />;
  const at = (iso: string | null) => (iso ? formatStoreDate(iso, timeZone, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : <span className="mx-note">Not recorded</span>);
  const cur = d.currencyCode ?? d.linkedOrder?.currencyCode ?? "";
  const amount = (n: number | null, why: string | null) => (n === null ? unknown(why) : cur ? money(n, cur) : <span>{n.toLocaleString("en-US")} <span className="mx-note">(currency not reported)</span></span>);
  return (
    <div className="mx-stack" data-testid="shipment-panel">
      <section className="mx-order-section" aria-label="Shipment">
        <h3 className="mx-section-title">{d.trackingNumber ?? d.merchantReference ?? d.providerShipmentId} <Badge tone="neutral">{label(d.status)}</Badge></h3>
        <dl className="mx-kv-grid">
          <Row label="Courier">{label(d.provider)}</Row>
          <Row label="Tracking number">{d.trackingNumber ?? <span className="mx-note">Not recorded</span>}</Row>
          <Row label="Your reference">{d.merchantReference ?? <span className="mx-note">Not recorded</span>}</Row>
          <Row label="Kind">{label(d.kind)}</Row>
          <Row label="Status">{label(d.status)}{d.rawStatusLabel ? <span className="mx-note"> · courier says “{d.rawStatusLabel}”</span> : null}</Row>
          <Row label="Courier code">{d.rawType ?? "?"} / {d.rawState ?? "?"}</Row>
          <Row label="Status since">{at(d.statusOccurredAt)}</Row>
          <Row label="Created at the courier">{at(d.providerCreatedAt)}</Row>
          <Row label="Last changed at the courier">{at(d.providerUpdatedAt)}</Row>
          <Row label="Last seen by Metrico">{at(d.lastSeenAt)}</Row>
        </dl>
      </section>

      <section className="mx-order-section" aria-label="Fees and cash" data-testid="shipment-fees">
        <h3 className="mx-section-title">Fees and cash on delivery</h3>
        <dl className="mx-kv-grid">
          <Row label="Delivery fee">{amount(d.shippingFeeAmount, d.unknown.shippingFee)}</Row>
          <Row label="Cash on delivery fee">{amount(d.codFeeAmount, "The courier has not reported a cash on delivery fee")}</Row>
          <Row label="Cash to collect">{amount(d.codAmount, d.unknown.codAmount)}</Row>
          <Row label="Currency">{d.currencyCode ?? unknown("The courier did not say which currency its amounts are in")}</Row>
        </dl>
        {d.unknown.shippingFee ? <p className="mx-note" style={{ margin: 0 }}>{d.unknown.shippingFee}. It is Unknown, not 0.</p> : null}
        {d.unknown.codAmount ? <p className="mx-note" style={{ margin: 0 }}>{d.unknown.codAmount}.</p> : null}
        {d.feeDetails ? <details><summary>Fee details from the courier</summary><pre className="mx-note" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{JSON.stringify(d.feeDetails, null, 2)}</pre></details> : null}
      </section>

      <section className="mx-order-section" aria-label="Destination and order" data-testid="shipment-order">
        <h3 className="mx-section-title">Destination and order</h3>
        <dl className="mx-kv-grid">
          <Row label="City">{d.destinationCity ?? unknown(d.unknown.destination)}</Row>
          <Row label="Zone">{d.destinationZone ?? unknown(d.unknown.destination)}</Row>
          <Row label="Linked order">{d.linkedOrder ? <button type="button" className="mx-link-button" onClick={() => onOpenOrder(d.linkedOrder!.id)} data-testid="shipment-order-link">{d.linkedOrder.name}</button> : unknown(d.unknown.order)}</Row>
          {d.linkedOrder ? <Row label="Order total">{d.linkedOrder.total === null ? unknown(null) : money(d.linkedOrder.total, d.linkedOrder.currencyCode)}</Row> : null}
          {d.linkedOrder ? <Row label="Order placed">{at(d.linkedOrder.createdAt)}</Row> : null}
        </dl>
        {d.unknown.destination ? <p className="mx-note" style={{ margin: 0 }}>{d.unknown.destination}.</p> : null}
        {d.unknown.order ? <p className="mx-note" style={{ margin: 0 }}>{d.unknown.order}.</p> : null}
        {d.replacedBy ? <p style={{ margin: 0 }}>Replaced by a newer shipment. <button type="button" className="mx-link-button" onClick={() => onOpenShipment(d.replacedBy!)}>Open it</button></p> : null}
        {d.replaces.length ? <ul className="mx-plain" aria-label="Replaces">{d.replaces.map((r) => <li key={r.id}>Replaces <button type="button" className="mx-link-button" onClick={() => onOpenShipment(r.id)}>{r.trackingNumber ?? r.id.slice(0, 8)}</button> <span className="mx-note">{label(r.status)}</span></li>)}</ul> : null}
        <p className="mx-note" style={{ margin: 0 }}>Receiver name, phone and address are not stored.</p>
        {notice ? <p className="mx-note" role="status" data-testid="shipment-link-notice">{notice}</p> : null}
        {canManage ? <ShipmentLinkEditor storeId={storeId} shipmentId={shipmentId} linked={!!d.linkedOrder} linkedOrderName={d.linkedOrder?.name} timeZone={timeZone} onChanged={(m) => { setNotice(m); setAttempt((n) => n + 1); }} /> : <p className="mx-note" style={{ margin: 0 }}>Only owners and admins can link or unlink a shipment.</p>}
      </section>

      <section className="mx-order-section" aria-label="Status history" data-testid="shipment-history">
        <h3 className="mx-section-title">Status history</h3>
        {d.statusHistory.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No status changes have been recorded.</p> : (
          <ol className="mx-timeline" aria-label="Shipment status history">
            {d.statusHistory.map((e) => <li key={e.id}><strong>{figure(label(e.status))}</strong> <span className="mx-note">{at(e.occurredAt)}{e.rawType || e.rawState !== null ? ` · courier ${e.rawType ?? "?"}/${e.rawState ?? "?"}` : ""}{e.source ? ` · ${label(e.source)}` : ""}</span></li>)}
          </ol>
        )}
      </section>

      <section className="mx-order-section" aria-label="Link history" data-testid="shipment-links">
        <h3 className="mx-section-title">Who linked it to an order</h3>
        {(named ?? d.linkHistory).length === 0 ? <p className="mx-note" style={{ margin: 0 }}>It has not been linked or unlinked.</p> : (
          <DataTable caption="Shipment link history" rows={named ?? d.linkHistory} rowKey={(l) => l.id} columns={[
            { key: "w", header: "When", render: (l) => at(l.createdAt) },
            { key: "a", header: "What", render: (l) => (l.action === "LINKED" ? "Linked to an order" : l.action === "REJECTED" ? "Said it is not that order" : "Unlinked") },
            { key: "m", header: "How", render: (l) => (l.method === "MANUAL" ? "By a person" : "Automatic exact match") },
            { key: "b", header: "By", render: (l) => (l.actorUserId ? actorText(l as { actorUserId: string | null; actorName?: string | null }) : <span className="mx-note">Automatic</span>) },
            { key: "r", header: "Reason", render: (l) => l.reason ?? <span className="mx-note">None given</span> },
          ]} />
        )}
      </section>
    </div>
  );
}
