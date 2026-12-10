import type { UnifiedProductAdsDetail } from "@/modules/analytics/unified-analytics.types";
import type { EvidenceItem, FindingDecision, FindingItem } from "@/modules/advisor/advisor-feed.api";
import type { ForecastItem } from "./forecast.api";
import { SOURCE_LABEL } from "./planning.model";

/* Stock next to the ads running on a product, and the decision that joins them. Pure functions. Cover or lead time that is not known says what is missing: never 0. */

export type CoverView = {
  /** The shortest cover across the product's variants that have a forecast, in days. Null when none has one. */
  days: number | null;
  text: string;
  /** Why there is no number, or null when there is one. */
  missing: string | null;
  /** The variant with the least cover, so the merchant knows which one to look at. */
  worst: string | null;
  variants: { id: string; name: string; cover: string; state: string; reorder: string | null }[];
};

const nameOf = (v: Pick<ForecastItem["variant"], "title"> & { displayName?: string | null; sku?: string | null }) => v.displayName || v.title || v.sku || "Variant";
const fmtDays = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${n === 1 ? "day" : "days"}`;

/** Days of cover for a product: the least cover of any variant, since one variant selling out stops the ads on it earning. */
export function coverOf(items: ForecastItem[]): CoverView {
  const variants = items.map((i) => {
    const f = i.forecast;
    const cover = f.state === "OUT_OF_STOCK" ? "Out of stock" : f.daysOfCover === null ? (f.state === "NO_DEMAND" ? "No sales" : "Unknown") : fmtDays(f.daysOfCover);
    return { id: i.variantId, name: nameOf(i.variant as never), cover, state: f.state, reorder: f.status === "REORDER_NOW" ? "Reorder now" : f.status === "REORDER_SOON" ? "Reorder soon" : null };
  });
  const known = items.filter((i) => i.forecast.state === "OUT_OF_STOCK" || (i.forecast.state === "FORECAST" && i.forecast.daysOfCover !== null));
  if (known.length === 0) {
    const first = items[0]?.forecast;
    const missing = items.length === 0 ? "This product has no variants with stock Metrico can read." : first?.reason ?? (first?.state === "NO_DEMAND" ? "No sales in the last weeks, so there is no cover to work out." : first?.state === "NOT_ENOUGH_HISTORY" ? "Not enough sales history yet to work out cover." : "Stock is not tracked or has no forecast yet.");
    return { days: null, text: "Unknown", missing, worst: null, variants };
  }
  const worst = known.reduce((a, b) => ((a.forecast.state === "OUT_OF_STOCK" ? 0 : a.forecast.daysOfCover!) <= (b.forecast.state === "OUT_OF_STOCK" ? 0 : b.forecast.daysOfCover!) ? a : b));
  const days = worst.forecast.state === "OUT_OF_STOCK" ? 0 : worst.forecast.daysOfCover!;
  // 0 here is a real zero: the variant is out of stock now, which the forecast states. It is not a stand-in for unknown.
  return { days, text: worst.forecast.state === "OUT_OF_STOCK" ? "Out of stock now" : fmtDays(days), missing: null, worst: items.length > 1 ? nameOf(worst.variant as never) : null, variants };
}

export type LeadTimeView = {
  days: number | null;
  text: string;
  /** Where the number came from, in words. */
  source: string;
  confirmed: boolean;
  supplier: string | null;
  supplierSource: string | null;
  /** Plain-words problem to fix, or null. */
  missing: string | null;
};

/** Lead time and supplier for the variant that sets the cover, with where each came from. A default the merchant never confirmed says so. */
export function leadTimeOf(item: ForecastItem | null | undefined): LeadTimeView {
  if (!item) return { days: null, text: "Unknown", source: SOURCE_LABEL.NONE, confirmed: false, supplier: null, supplierSource: null, missing: "No lead time is saved for this product, so Metrico cannot say when an order would arrive." };
  const p = item.forecast.planning;
  const src = item.planningSources.leadTimeDays;
  const none = src === "NONE";
  return {
    days: none ? null : p.leadTimeDays,
    text: none ? "Unknown" : fmtDays(p.leadTimeDays),
    source: SOURCE_LABEL[src],
    confirmed: p.merchantConfirmed,
    supplier: item.supplier,
    supplierSource: item.supplier ? SOURCE_LABEL[item.planningSources.supplierName] : null,
    missing: none ? "No lead time is saved for this product, so Metrico cannot say when an order would arrive." : !p.merchantConfirmed ? `${fmtDays(p.leadTimeDays)} is a default you have not confirmed, so the reorder date is only an estimate.` : null,
  };
}

export type MappedCampaign = { id: string; name: string; provider: string; ads: number };
/** The campaigns whose ads are mapped to this product with an exact mapping, and how many ads each has. Shared or ambiguous mappings never count: they do not belong to one product. */
export function campaignsOf(detail: Pick<UnifiedProductAdsDetail, "mapping"> | null | undefined): MappedCampaign[] {
  const by = new Map<string, MappedCampaign>();
  for (const e of detail?.mapping.evidence ?? []) {
    if (e.mappingType !== "EXACT" || !e.campaign) continue;
    const key = `${e.provider}:${e.campaign.id}`;
    const cur = by.get(key) ?? { id: e.campaign.id, name: e.campaign.name, provider: String(e.provider), ads: 0 };
    cur.ads += 1;
    by.set(key, cur);
  }
  return [...by.values()].sort((a, b) => b.ads - a.ads || a.name.localeCompare(b.name));
}

/** This product's share of all the ad spend that is mapped to a product, as a fraction. Null when either side is not known or the total is 0. */
export function spendShare(productSpend: number | null | undefined, mappedTotal: number | null | undefined): number | null {
  if (typeof productSpend !== "number" || typeof mappedTotal !== "number" || mappedTotal <= 0) return null;
  return Math.min(1, productSpend / mappedTotal);
}

/** The open findings whose decision is about this product or one of its variants. */
export function decisionsFor(findings: FindingItem[], productId: string, variantIds: string[]): FindingItem[] {
  const ids = new Set([productId, ...variantIds]);
  return findings.filter((f) => {
    const t = f.decision?.target;
    return Boolean(f.decision) && ((t && (t.type === "PRODUCT" || t.type === "VARIANT") && t.id !== null && ids.has(t.id)) || ((f.subject.type === "PRODUCT" || f.subject.type === "VARIANT") && f.subject.id !== null && ids.has(f.subject.id)));
  });
}

export type StockLine = { key: string; label: string; text: string; unknown: boolean };
const STOCK_KEY = /cover|leadtime|lead_time|supplier|stock|available|incoming|units?ToOrder|reorder|daysUntil/i;
/** The stock numbers a decision rests on, read from the evidence its STOCK reasons point to, so the cover and lead time sit inside the decision card. An unknown value reads Unknown. */
export function stockLines(decision: Pick<FindingDecision, "because"> | null | undefined, evidence: Pick<EvidenceItem, "key" | "label" | "value" | "unit" | "state">[], format: (e: Pick<EvidenceItem, "key" | "label" | "value" | "unit" | "state">) => string): StockLine[] {
  if (!decision) return [];
  const keys = decision.because.filter((b) => b.domain === "STOCK").flatMap((b) => b.evidenceKeys);
  const wanted = keys.length ? keys : [];
  const seen = new Set<string>();
  const out: StockLine[] = [];
  for (const k of wanted) {
    const e = evidence.find((x) => x.key === k);
    if (!e || seen.has(k) || !STOCK_KEY.test(`${e.key} ${e.label}`)) continue;
    seen.add(k);
    const unknown = e.value === null || e.state === "UNKNOWN";
    out.push({ key: e.key, label: e.label, text: unknown ? "Unknown" : format(e), unknown });
  }
  return out;
}

type InventoryRow = { variant: { id?: string; title: string; displayName?: string | null; sku?: string | null }; inventoryItemId: string; tracked: boolean; available: number; daysCover: number | null; unitsPerDay: number };
/** A demo inventory row as the forecast item the cover and lead-time views read. The server's demo has days of cover per variant and the store's default lead time (never confirmed),
   not a per-variant forecast: so there is no reorder status and no supplier, and a variant with no days of cover says why. */
export function forecastItemFromInventory(row: InventoryRow, leadTimeDays: number | null): ForecastItem {
  const known = row.tracked && row.daysCover !== null;
  return {
    variantId: row.variant.id ?? row.inventoryItemId,
    variant: { title: row.variant.title, displayName: row.variant.displayName ?? null, sku: row.variant.sku ?? null },
    supplier: null,
    planningSources: { leadTimeDays: leadTimeDays === null ? "NONE" : "STORE", safetyBufferDays: "STORE", supplierName: "NONE" },
    forecast: {
      state: known ? "FORECAST" : "NOT_ENOUGH_HISTORY", reason: row.tracked ? (known ? null : "Not enough sales yet to work out days of cover.") : "Stock is not tracked for this variant.", status: null,
      stock: { available: row.available, incoming: 0, position: row.available }, unitsPerDay: row.unitsPerDay, daysOfCover: row.daysCover,
      planning: { leadTimeDays: leadTimeDays ?? 0, safetyBufferDays: 0, coverDays: 0, merchantConfirmed: false },
    },
  } as unknown as ForecastItem;
}
