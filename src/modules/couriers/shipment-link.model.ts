/* Words and checks for linking courier shipments to orders. Pure functions. */

const WAITING: Record<string, string> = {
  LINK: "Exactly one order matches, so it should link on its own shortly.",
  NO_REFERENCE: "The courier sent no order number, and no order has this tracking number.",
  NO_ORDER: "No Shopify order has this reference yet. If the order is still syncing it will link on its own; otherwise link it by hand.",
  AMBIGUOUS_ORDER: "More than one order has this reference or tracking number, so Metrico will not guess.",
  AMBIGUOUS_SHIPMENT: "More than one shipment carries this reference or tracking number, so Metrico will not guess.",
  MANUAL_HISTORY: "A person changed this shipment's link, so it stays as it is until a person links it.",
  CONFLICT: "Its order number points to one order and its tracking number to another, so Metrico will not guess.",
  PARCEL_OLDER_THAN_ORDER: "The order with this number was placed after this shipment was made, so it is not its order.",
  REJECTED: "A person said it does not belong to the order that matches it.",
  ALREADY_LINKED: "It is already linked. Reload the list.",
  RACE: "It changed while being matched. Reload the list.",
  NOT_FOUND: "It could not be found.",
};
export const waitingText = (code: string) => WAITING[code] ?? "It is waiting to be matched.";

export const REASON_MIN = 3;
export const REASON_MAX = 500;
/** The reason is required and kept in the link history. */
export function reasonErrors(reason: string): string[] {
  const t = reason.trim();
  if (t.length < REASON_MIN) return ["Say why, in a few words."];
  if (t.length > REASON_MAX) return [`Keep the reason under ${REASON_MAX} characters.`];
  return [];
}

type ErrorLike = { status?: number; code?: string; message?: string };
/** A refusal in words a merchant can act on. */
export function linkFailureText(e: unknown, fallback = "That did not work. Try again."): string {
  const err: ErrorLike = e && typeof e === "object" ? (e as ErrorLike) : {};
  if (err.status === 403) return "Only owners and admins can link or unlink shipments.";
  if (err.status === 429) return "Too many link changes this hour. Try again later.";
  if (err.code === "ALREADY_LINKED") return "That shipment is already linked to this order.";
  if (err.code === "NOT_LINKED") return "That shipment is not linked to an order any more. Reload and try again.";
  if (err.code === "LINK_CONFLICT") return err.message || "The shipment changed while you were working on it. Reload and try again.";
  if (err.code === "ORDER_NOT_FOUND") return "That order was not found.";
  if (err.code === "SHIPMENT_NOT_FOUND") return "That shipment was not found.";
  return err.message?.trim() || fallback;
}

/** Who made a link change: their name, a plain "Automatic" for the exact-match robot, and only when a person has no name on file, an honest "A team member". */
export function actorText(l: { actorUserId: string | null; actorName?: string | null }): string {
  if (l.actorName) return l.actorName;
  return l.actorUserId ? "A team member" : "Automatic";
}

/** "3 shipments are waiting" when the server says how many; otherwise nothing is claimed. */
export function waitingCount(total: number | undefined | null, shown: number): string | null {
  if (typeof total !== "number") return null;
  if (total === 0) return null;
  return total > shown ? `${total.toLocaleString("en-US")} ${total === 1 ? "shipment is" : "shipments are"} waiting. Showing ${shown.toLocaleString("en-US")}.` : `${total.toLocaleString("en-US")} ${total === 1 ? "shipment is" : "shipments are"} waiting.`;
}

/** What a shipment is called in a list. */
export const shipmentName = (s: { trackingNumber: string | null; merchantReference: string | null; providerShipmentId?: string; id: string }) => s.trackingNumber ?? s.merchantReference ?? s.providerShipmentId ?? s.id.slice(0, 8);

const REASONS: Record<string, string> = {
  ORDER_NUMBER_IN_NOTE: "the order number is written on the shipment",
  SAME_CASH: "same cash amount",
  SAME_REGION: "same governorate",
  SAME_AREA: "same area",
  SAME_ITEMS: "same number of items",
  CLOSE_DATE: "sent soon after the order",
};
/** Why an order is suggested, as one sentence. A reason this app does not know is left out. */
export function suggestionReasons(reasons: string[]): string {
  const known = reasons.flatMap((r) => (REASONS[r] ? [REASONS[r]] : []));
  if (known.length === 0) return "";
  const text = known.length === 1 ? known[0]! : `${known.slice(0, -1).join(", ")} and ${known[known.length - 1]}`;
  return `${text[0]!.toUpperCase()}${text.slice(1)}.`;
}

type WithSuggestions = { id: string; suggestions?: Array<{ orderId: string; orderName: string; strength: string }> };
/** The likely matches that can be confirmed together: one order for each shipment, and no order twice. */
export function likelyMatches(items: WithSuggestions[]) {
  const likely = items.flatMap((i) => (i.suggestions ?? []).filter((s) => s.strength === "LIKELY").slice(0, 1).map((s) => ({ shipmentId: i.id, orderId: s.orderId })));
  return likely.filter((a) => likely.filter((b) => b.orderId === a.orderId).length === 1);
}
