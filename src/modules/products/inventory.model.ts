import type { InventoryItem, LocationSource, Quantities, StockDay, StockState, VariantStock } from "./inventory.api";

/* Words and formatting for stock. Pure functions. Unknown is never 0; a real 0 is 0; negative available is oversold. */

export const units = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const STATE_LABEL: Record<StockState, { text: string; tone: "success" | "neutral" | "warning" }> = {
  KNOWN: { text: "Counted", tone: "success" },
  UNTRACKED: { text: "Not tracked by Shopify", tone: "neutral" },
  NO_COUNTED_LOCATION: { text: "No counted location", tone: "warning" },
};
export const SOURCE_LABEL: Record<LocationSource, string> = { MERCHANT: "Your choice", SHOPIFY: "From Shopify", ONLY_LOCATION: "Only location", UNDECIDED: "Needs your choice", INACTIVE: "Inactive in Shopify" };

/** The value of one quantity, or "Unknown" when the stock is not known. */
export const quantity = (s: Pick<VariantStock, "counted">, key: keyof Quantities) => (s.counted === null ? "Unknown" : units(s.counted[key]));

/** "also 12 at locations that are not counted" or null. */
export function excludedText(s: Pick<VariantStock, "excluded">): string | null {
  const e = s.excluded;
  if (!e) return null;
  return `Also ${units(e.onHand)} on hand${e.available !== e.onHand ? ` (${units(e.available)} available)` : ""} at locations that are not counted.`;
}

export const oversoldText = (s: Pick<VariantStock, "oversold" | "counted">) => (s.oversold && s.counted ? `Oversold by ${units(Math.abs(s.counted.available))}: more was sold than Shopify has.` : null);
export const variantName = (i: Pick<InventoryItem, "product" | "variant">) => (i.variant.displayName && i.variant.displayName !== i.product.title ? i.variant.displayName : i.variant.title && i.variant.title !== "Default Title" ? `${i.product.title} · ${i.variant.title}` : i.product.title);

/** What a "which locations count" select shows for a location: a choice of true, false or null (follow Shopify). */
export const choiceValue = (l: { source: LocationSource; counts: boolean }) => (l.source === "MERCHANT" ? (l.counts ? "yes" : "no") : "auto");
export const choiceToSetting = (v: string): boolean | null => (v === "yes" ? true : v === "no" ? false : null);

/** Days with a known figure keep it; a day before the first observation is null and is drawn as a gap. */
export const historyValues = (days: StockDay[], key: keyof Quantities) => days.map((d) => d[key]);
export const knownDays = (days: StockDay[]) => days.filter((d) => d.available !== null).length;
export const stockOutDays = (days: StockDay[]) => days.filter((d) => d.available !== null && d.available <= 0).length;
