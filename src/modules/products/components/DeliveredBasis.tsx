import { DELIVERED_NOTE, deliveryParts, isDelivered, type ProductDelivery, type RevenueBasis } from "../product-delivery.model";

/** Said once on a screen whose product money counts delivered orders only. */
export const DeliveredNote = ({ basis }: { basis: RevenueBasis | null | undefined }) => (isDelivered(basis) ? <p className="mx-note" style={{ margin: 0 }} data-testid="delivered-note">{DELIVERED_NOTE}</p> : null);
/** Beside units sold: what is on its way and what was not delivered, on a line each so a column of them stays narrow. */
export function DeliveryUnits({ delivery }: { delivery: ProductDelivery | null | undefined }) {
  const parts = deliveryParts(delivery);
  return parts.length ? <span data-testid="delivery-units">{parts.map((p) => <span key={p} className="mx-note" style={{ display: "block" }}>{p}</span>)}</span> : null;
}
