import { guardMoney } from "@/shared/lib/money-access";
import type { MappingMethodSpend, SpendReconciliation } from "@/modules/analytics/unified-analytics.types";
import { reasonText } from "./unknown-reason";

/* Showing Product × Ads honestly: every unit of ad spend is Mapped (one product behind the ad) or Unmapped (never spread
   across products). When the numbers do not reconcile or are not known, they read Unknown, never 0. Pure functions. */

export const money = guardMoney((n: number, currency: string) => `${currency} ${Math.abs(n) < 100 ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`);
export const percent = (fraction: number) => `${(fraction * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
const amount = (n: number | null, currency: string) => (n === null ? "Unknown" : money(n, currency));

export const UNMAPPED_REASONS = [
  { key: "shared" as const, label: "Shared across products", help: "The ad promotes several products or a collection, so no single product owns the spend." },
  { key: "ambiguous" as const, label: "Mapping not confident", help: "The ad has mappings, but none is confident enough, or they disagree." },
  { key: "noMapping" as const, label: "No product mapping", help: "The ad has no product mapping, or the platform does not report this spend per ad." },
];

export type ReconciliationView = {
  total: string;
  /** False when mapped plus unmapped could not be shown as a split. */
  split: boolean;
  mapped: { text: string; share: string | null };
  unmapped: { text: string; share: string | null; reasons: { key: string; label: string; help: string; text: string }[] };
  /** Plain-words problem, or null when everything adds up. */
  problem: string | null;
};

export function describeReconciliation(r: SpendReconciliation | undefined, currency: string): ReconciliationView {
  if (!r) return { total: "Unknown", split: false, mapped: { text: "Unknown", share: null }, unmapped: { text: "Unknown", share: null, reasons: UNMAPPED_REASONS.map((x) => ({ ...x, text: "Unknown" })) }, problem: "This server does not send the mapped and unmapped split yet." };
  const split = r.state === "KNOWN" && r.reconciles;
  const share = (v: number | null) => (v === null ? null : percent(v));
  return {
    total: amount(r.totalSpend, currency),
    split,
    mapped: { text: split ? amount(r.mapped.spend, currency) : "Unknown", share: split ? share(r.mapped.share) : null },
    unmapped: {
      text: split ? amount(r.unmapped.spend, currency) : "Unknown",
      share: split ? share(r.unmapped.share) : null,
      reasons: UNMAPPED_REASONS.map((x) => ({ ...x, text: split ? amount(r.unmapped.byReason[x.key], currency) : "Unknown" })),
    },
    problem: split ? null : r.state === "UNKNOWN" && r.totalSpend === null
      ? "Total ad spend is not known yet: an ad account has no data or an unknown currency, so the split is Unknown rather than 0."
      : "The mapped and unmapped spend do not add up to the total, for example after a late correction from the ad platform. The split is not shown until it does.",
  };
}

/** A product's contribution figure: null is Unknown, and says what to do when the cost is the reason. */
export function describeContribution(value: number | null, currency: string, kind: "before" | "after", reason?: string | null, lines?: number | null): { text: string; known: boolean; hint: string | null } {
  if (value !== null) return { text: money(value, currency), known: true, hint: null };
  if (reason === "RECALCULATING") return { text: "Being recalculated", known: false, hint: reasonText(reason) };
  if (reason === "UNREADABLE_LINES" || reason === "TAX_NOT_READ") return { text: "Unknown", known: false, hint: reasonText(reason, lines) };
  return { text: "Unknown", known: false, hint: kind === "before" ? "Needs a cost for every unit sold. Add costs in Settings → Costs." : "Needs contribution before ads and spend for every mapped ad." };
}

/** The short tag beside an unknown contribution. None while it is being recalculated: the figure itself says so. */
export const contributionTag = (kind: "before" | "after", reason?: string | null): string | null => (reason === "RECALCULATING" ? null : reason === "UNREADABLE_LINES" ? "Order lines not readable" : reason === "TAX_NOT_READ" ? "VAT not read yet" : kind === "before" ? "Add costs" : "Needs costs and spend");

/** "Confirmed by you: EGP 400 (2 ads), Catalog: EGP 150 (1 ad)". Empty when there is nothing mapped. */
export function describeMethods(methods: MappingMethodSpend[] | undefined, currency: string): string {
  if (!methods || methods.length === 0) return "";
  const name: Record<string, string> = { MANUAL: "Confirmed by you", CATALOG: "Catalog or product set", DIRECT_AD: "Direct product ad" };
  return methods.map((m) => `${name[m.method] ?? m.label}: ${money(m.spend, currency)} (${m.ads} ${m.ads === 1 ? "ad" : "ads"})`).join(" · ");
}
