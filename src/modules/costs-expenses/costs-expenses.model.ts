import { parseAmount } from "@/modules/settings/costs-live.model";
import type { CostKind, CostMonth, CostPayment, CostRow, CostWarning, LossReason, StockLossInput } from "./costs-expenses.api";

/* Words for the Costs and expenses page. Nothing here adds money up. */

export const KIND_LABEL: Record<CostKind, string> = {
  STOCK: "Stock order", SALARY: "Salary", RENT: "Rent", UTILITIES: "Bills", SOFTWARE: "Apps and tools", MARKETING: "Marketing", OTHER: "Other", NOT_A_COST: "Not a cost",
  PRODUCT_COST: "Products sold", ADS: "Ads", SHIPPING: "Shipping", PAYMENT_FEES: "Payment fees", RETURNS: "Returns", ORDER_COSTS: "Order costs", STOCK_LOSS: "Lost or damaged stock",
};
export const kindLabel = (kind: string) => KIND_LABEL[kind as CostKind] ?? "Other";

/** What the merchant filters by, each with the server's kinds behind it. */
export const FILTERS: { id: string; label: string; kinds: CostKind[] }[] = [
  { id: "stock", label: "Stock orders", kinds: ["STOCK"] },
  { id: "salaries", label: "Salaries", kinds: ["SALARY"] },
  { id: "rent", label: "Rent and bills", kinds: ["RENT", "UTILITIES"] },
  { id: "apps", label: "Apps and tools", kinds: ["SOFTWARE"] },
  { id: "ads", label: "Ads and marketing", kinds: ["ADS", "MARKETING"] },
  { id: "products", label: "Products sold", kinds: ["PRODUCT_COST"] },
  { id: "losses", label: "Lost or damaged stock", kinds: ["STOCK_LOSS"] },
  { id: "shipping", label: "Shipping", kinds: ["SHIPPING"] },
  { id: "fees", label: "Payment fees", kinds: ["PAYMENT_FEES"] },
  { id: "other", label: "Other", kinds: ["OTHER", "NOT_A_COST", "RETURNS", "ORDER_COSTS"] },
];
/** The filters that have something in this month, with how many rows. The one that is chosen stays, also with none. */
export function chips(byKind: CostMonth["totals"]["byKind"], rows: number, chosen: string) {
  const count = (kinds: CostKind[]) => byKind.filter((k) => kinds.includes(k.kind)).reduce((n, k) => n + k.rows, 0);
  return [{ id: "", label: "All", count: rows }, ...FILTERS.map((f) => ({ id: f.id, label: f.label, count: count(f.kinds) })).filter((f) => f.count > 0 || f.id === chosen)];
}
export const kindsOf = (id: string) => FILTERS.find((f) => f.id === id)?.kinds.join(",");

const REPEAT: Record<NonNullable<CostRow["repeat"]>, string> = { ONCE: "One time", WEEKLY: "Every week", BIWEEKLY: "Every 2 weeks", MONTHLY: "Every month", QUARTERLY: "Every 3 months", YEARLY: "Every year" };
export const repeatLabel = (r: Pick<CostRow, "repeat">) => (r.repeat ? REPEAT[r.repeat] : "Worked out by Metrico");

type State = { text: string; tone: "danger" | "warning" | "success" | "neutral" };
const STATE: Record<CostPayment["status"], State> = {
  LATE: { text: "Late", tone: "danger" }, DUE_SOON: { text: "Due soon", tone: "warning" }, UPCOMING: { text: "Still to pay", tone: "neutral" }, PLANNED: { text: "Planned", tone: "neutral" }, PAID: { text: "Paid", tone: "success" }, SKIPPED: { text: "Skipped", tone: "neutral" },
};
/** The state of a row: its most urgent payment. Nothing for a cost the company takes itself, or one with no payment in the month. */
export function rowState(r: Pick<CostRow, "payments">): State | null {
  const urgent = (["LATE", "DUE_SOON", "UPCOMING", "PLANNED", "PAID", "SKIPPED"] as const).find((s) => r.payments.some((p) => p.status === s));
  if (!urgent) return null;
  const partly = urgent !== "PAID" && urgent !== "SKIPPED" && r.payments.some((p) => p.status === "PAID");
  return partly ? { ...STATE[urgent], text: `${STATE[urgent].text}, part paid` } : STATE[urgent];
}

/** The small line under an amount, only when it has VAT. */
export function vatLine(r: Pick<CostRow, "vat">, money: (n: number) => string): string | null {
  if (!r.vat || r.vat.amount === 0) return null;
  return r.vat.amount === null ? "VAT not fully known" : `incl. ${money(r.vat.amount)} VAT`;
}

/** An amount as the server knows it. A part of it is never shown as all of it. */
export const amountText = (f: { amount: number | null; knownAmount: number }, money: (n: number) => string) => (f.amount !== null ? money(f.amount) : f.knownAmount > 0 ? `At least ${money(f.knownAmount)}` : "Unknown");

/** "16,703.75 paid, 1,374.74 still to pay". Parts the server does not know are left out. */
export function billsText(b: CostMonth["totals"]["bills"], money: (n: number) => string): string[] {
  if (b.total === 0) return ["No payment this month."];
  const parts = [b.paid === null ? null : `${money(b.paid)} paid`, b.stillToPay === null ? null : b.stillToPay === 0 ? "nothing still to pay" : `${money(b.stillToPay)} still to pay`].filter(Boolean).join(", ");
  return [
    ...(parts ? [`${parts}.`] : []),
    ...(b.late ? [`${money(b.late)} of it is late.`] : []),
    ...(b.notConverted > 0 ? [`${b.notConverted} in another currency ${b.notConverted === 1 ? "has" : "have"} no exchange rate yet and ${b.notConverted === 1 ? "is" : "are"} left out.`] : []),
  ];
}

/** Why the cost of a month and its payments are not the same, for the row that is open. */
export function profitNote(r: Pick<CostRow, "source" | "kind" | "repeat">): string {
  if (r.source === "STOCK_ORDER") return "Stock is not a cost when you buy it. Each piece becomes a cost on the day it sells.";
  if (r.source === "STOCK_LOSS") return "You paid for this when you bought it and it was never sold, so its cost counts on this day. It is no payment.";
  if (r.kind === "NOT_A_COST") return "This lowers your cash and never your profit.";
  if (r.source === "AUTOMATIC") return "Metrico works this out from your orders and connected accounts.";
  return r.repeat === "ONCE" ? "This is what it puts into the profit of this month." : "This is the part that belongs to this month. A yearly payment is spread over its 12 months.";
}

/** Where a cost Metrico works out is changed or explained. */
export const AUTOMATIC_LINK: Partial<Record<CostKind, { href: string; label: string }>> = {
  PRODUCT_COST: { href: "/app/finance?tab=expenses&view=settings", label: "Set the cost of each product" },
  ADS: { href: "/app/ads", label: "Open Ads" },
  SHIPPING: { href: "/app/settings?tab=shipping", label: "Choose where shipping costs come from" },
  PAYMENT_FEES: { href: "/app/finance?tab=expenses&view=settings", label: "Set your payment fees" },
  RETURNS: { href: "/app/finance?tab=expenses&view=settings&part=returns", label: "Check your returns" },
  ORDER_COSTS: { href: "/app/finance?tab=expenses&view=settings", label: "Set the costs of each order" },
};

/** What is probably wrong with the packaging costs of the month. Nothing for a warning this app does not know. */
export function warningText(w: CostWarning): string | null {
  const rows = w.rows.map((r) => r.name).join(", ");
  if (!rows) return null;
  if (w.key === "PACKAGING_COUNTED_TWICE") return `Packaging is a cost of each order${w.items.length ? ` (${w.items.join(", ")})` : ""} and an expense too (${rows}). Your profit is probably too low. Keep one of them.`;
  if (w.key === "PACKAGING_NOT_IN_PROFIT") return `You bought packaging as a stock order (${rows}). It is in no cost, so your profit is probably too high. Add it as an expense or as a cost of each order.`;
  return null;
}

/* ---- Lost or damaged stock ---- */
export type LossDraft = { variantId: string; units: string; reason: LossReason; date: string; unitCost: string; notes: string };
export const blankLoss = (today: string): LossDraft => ({ variantId: "", units: "", reason: "DAMAGED", date: today, unitCost: "", notes: "" });
export const productName = (v: { productTitle: string; variantTitle: string | null }) => (v.variantTitle && !["Default Title", "Default"].includes(v.variantTitle) ? `${v.productTitle} (${v.variantTitle})` : v.productTitle);
/** An empty cost is left out, so the server uses the product cost of that day. It is never sent as 0. */
export function buildLoss(d: LossDraft, today: string): { value: StockLossInput; errors?: undefined } | { errors: string[]; value?: undefined } {
  const errors: string[] = [], units = parseAmount(d.units), unitCost = parseAmount(d.unitCost);
  if (!d.variantId) errors.push("Choose a product.");
  if (units === null || !Number.isInteger(units) || units < 1) errors.push("Pieces must be a whole number, 1 or more.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) errors.push("Choose the day.");
  else if (d.date > today) errors.push("The day must be today or earlier.");
  if (d.unitCost.trim() && unitCost === null) errors.push("The cost of one piece must be a number, like 12.50.");
  return errors.length ? { errors } : { value: { date: d.date, variantId: d.variantId, units: units!, reason: d.reason, ...(unitCost === null ? {} : { unitCost }), notes: d.notes.trim() || null } };
}
