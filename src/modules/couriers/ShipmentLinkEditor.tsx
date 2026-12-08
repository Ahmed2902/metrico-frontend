"use client";

import { useEffect, useState } from "react";
import { Button } from "@/shared/design-system";
import { getOrders, type OrderListItem } from "@/modules/orders/orders-list.api";
import { formatStoreDate } from "@/shared/lib/store-time";
import { linkShipment, unlinkShipment } from "./shipment-link.api";
import { linkFailureText, reasonErrors, REASON_MAX } from "./shipment-link.model";

/* Link a shipment to an order, move it to another one, or unlink it. The reason is required and kept in the link history.
   Only owners and admins get this; everyone else reads. Nothing is guessed: a person picks the order. */
export function ShipmentLinkEditor({ storeId, shipmentId, linkedOrderName, linked, timeZone, onChanged }: { storeId: string; shipmentId: string; linked: boolean; linkedOrderName?: string | null; timeZone: string; onChanged: (message: string) => void }) {
  const [mode, setMode] = useState<"idle" | "link" | "unlink">("idle");
  const [q, setQ] = useState("");
  const [orders, setOrders] = useState<OrderListItem[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== "link") return;
    let cancelled = false;
    setOrders(null); setSearchError(null);
    const t = setTimeout(() => {
      getOrders(storeId, { q: q.trim() || undefined }, 1, 10)
        .then((r) => { if (!cancelled) setOrders(r.items); })
        .catch((e: unknown) => { if (!cancelled) setSearchError(e instanceof Error ? e.message : "Could not search orders."); });
    }, q ? 250 : 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [mode, q, storeId]);

  const close = () => { setMode("idle"); setQ(""); setOrderId(""); setReason(""); setErrors([]); };
  async function submit() {
    const found = [...(mode === "link" && !orderId ? ["Choose the order this shipment belongs to."] : []), ...reasonErrors(reason)];
    setErrors(found);
    if (found.length) return;
    setBusy(true);
    try {
      const picked = orders?.find((o) => o.id === orderId);
      if (mode === "link") await linkShipment(storeId, shipmentId, orderId, reason.trim());
      else await unlinkShipment(storeId, shipmentId, reason.trim());
      close();
      onChanged(mode === "link" ? `Linked to ${picked?.name ?? "the order"}.` : "Unlinked from the order.");
    } catch (e) { setErrors([linkFailureText(e)]); } finally { setBusy(false); }
  }

  if (mode === "idle") {
    return (
      <div className="mx-row" data-testid="shipment-link-actions">
        <Button onClick={() => setMode("link")}>{linked ? "Link to a different order" : "Link to an order"}</Button>
        {linked ? <Button variant="ghost" onClick={() => setMode("unlink")}>Unlink</Button> : null}
      </div>
    );
  }
  return (
    <form className="mx-stack" aria-label={mode === "link" ? "Link this shipment to an order" : "Unlink this shipment"} data-testid="shipment-link-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      {mode === "link" ? (
        <>
          {linked ? <p className="mx-note" style={{ margin: 0 }}>It is linked to {linkedOrderName ?? "an order"} now. Choosing another moves it, and the change is kept in the history.</p> : null}
          <label className="mx-filter-field"><span>Find the order</span><input aria-label="Find the order" value={q} onChange={(e) => { setQ(e.target.value); setOrderId(""); }} placeholder="Order number, such as #1042" /></label>
          {searchError ? <p className="mx-note" role="alert">{searchError}</p> : orders === null ? <p className="mx-note">Searching…</p> : orders.length === 0 ? <p className="mx-note">No orders match.</p> : (
            <fieldset className="mx-radio-group" data-testid="shipment-order-choices">
              <legend className="mx-visually-hidden">Orders</legend>
              {orders.map((o) => (
                <label key={o.id} className="mx-radio" data-order={o.id}>
                  <input type="radio" name="link-order" value={o.id} checked={orderId === o.id} onChange={() => setOrderId(o.id)} />
                  <span><strong>{o.name}</strong><small>{formatStoreDate(o.shopifyCreatedAt, timeZone, { month: "short", day: "numeric", year: "numeric" })}{o.displayFinancialStatus ? ` · ${o.displayFinancialStatus.toLowerCase().replace(/_/g, " ")}` : ""}{o.cancelledAt ? " · cancelled" : ""}</small></span>
                </label>
              ))}
            </fieldset>
          )}
        </>
      ) : <p className="mx-note" style={{ margin: 0 }}>Unlinking leaves {linkedOrderName ?? "the order"} without this shipment. Its delivery outcome goes back to what its other shipments say, or to no shipment.</p>}
      <label className="mx-filter-field"><span>Why (kept in the history)</span><textarea aria-label="Reason" rows={2} maxLength={REASON_MAX} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      {errors.length ? <ul role="alert" className="mx-form-errors">{errors.map((x) => <li key={x}>{x}</li>)}</ul> : null}
      <div className="mx-row">
        <Button variant="primary" type="submit" disabled={busy}>{busy ? "Saving…" : mode === "link" ? "Link shipment" : "Unlink shipment"}</Button>
        <Button variant="ghost" onClick={close} disabled={busy}>Cancel</Button>
      </div>
    </form>
  );
}
