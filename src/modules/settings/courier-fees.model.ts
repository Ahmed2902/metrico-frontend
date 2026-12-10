import type { FeeSet, FeeSetInput, FlagType, OverchargeFlag, Overcharges, RateCard, RateCardInput } from "./courier-fees.api";
import { parseAmount, startOfDay, type Built } from "./costs-live.model";

/* The expected courier fees form and the words around the overcharge list. Pure functions. An empty box is "not set", never 0, and a region left empty uses the default. */

export type FeeDraft = { deliveryFee: string; returnFee: string; codMode: "flat" | "percent"; cod: string };
export type RegionDraft = FeeDraft & { regionKey: string };
export type RateCardDraft = { defaults: FeeDraft; regions: RegionDraft[]; effective: string };

export const blankFees = (): FeeDraft => ({ deliveryFee: "", returnFee: "", codMode: "flat", cod: "" });
const text = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));
const draftOfSet = (s: FeeSet): FeeDraft => ({ deliveryFee: text(s.deliveryFee), returnFee: text(s.returnFee), codMode: s.codPercent !== null && s.codFlat === null ? "percent" : "flat", cod: text(s.codPercent !== null && s.codFlat === null ? s.codPercent : s.codFlat) });

/** The form as it stands today: the saved card, or empty boxes when there is none. */
export function draftOf(card: RateCard | null, today: string): RateCardDraft {
  const c = card?.current;
  return { defaults: c ? draftOfSet(c.defaults) : blankFees(), regions: c ? Object.entries(c.regions).map(([regionKey, set]) => ({ regionKey, ...draftOfSet(set) })) : [], effective: today };
}

const isBlank = (d: FeeDraft) => d.deliveryFee.trim() === "" && d.returnFee.trim() === "" && d.cod.trim() === "";

function setOf(d: FeeDraft, where: string, errors: string[]): FeeSetInput {
  const out: FeeSetInput = {};
  const read = (value: string, label: string, max?: number): number | undefined => {
    if (value.trim() === "") return undefined;
    const n = parseAmount(value);
    if (n === null) { errors.push(`${where}: ${label} must be a plain number, 0 or more.`); return undefined; }
    if (max !== undefined && n > max) { errors.push(`${where}: ${label} cannot be more than ${max}.`); return undefined; }
    return n;
  };
  const delivery = read(d.deliveryFee, "the delivery fee");
  const ret = read(d.returnFee, "the return fee");
  const cod = read(d.cod, d.codMode === "percent" ? "the COD percent" : "the flat COD fee", d.codMode === "percent" ? 100 : undefined);
  if (delivery !== undefined) out.deliveryFee = delivery;
  if (ret !== undefined) out.returnFee = ret;
  // A flat COD fee and a percent are never both sent: the form holds one of them.
  if (cod !== undefined) { if (d.codMode === "percent") out.codPercent = cod; else out.codFlat = cod; }
  return out;
}

/** What the person typed, as the exact request, or what is wrong. A region row with nothing typed is dropped. */
export function buildRateCard(d: RateCardDraft, currency: string, today: string, timeZone: string): Built<RateCardInput> {
  const errors: string[] = [];
  const defaults = setOf(d.defaults, "Default fees", errors);
  const seen = new Set<string>();
  const regions: NonNullable<RateCardInput["regions"]> = [];
  for (const r of d.regions) {
    if (isBlank(r)) continue;
    if (seen.has(r.regionKey)) { errors.push(`${r.regionKey} is listed twice. Keep one row per governorate.`); continue; }
    seen.add(r.regionKey);
    regions.push({ regionKey: r.regionKey, ...setOf(r, r.regionKey, errors) });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.effective)) errors.push("Choose the date these fees apply from.");
  if (Object.keys(defaults).length === 0 && regions.every((r) => Object.keys(r).length === 1)) errors.push("Enter at least one fee: a delivery fee, a return fee or a COD fee.");
  if (errors.length) return { errors };
  return { value: { currencyCode: currency, ...defaults, ...(regions.length ? { regions } : {}), effectiveFrom: startOfDay(d.effective, timeZone) } };
}

/** A server refusal in words. A newer card must start after the current one. */
export function saveFailure(e: unknown, currentFrom?: string | null): string {
  const err = e && typeof e === "object" ? (e as { status?: number; code?: string; message?: string }) : {};
  if (err.status === 403) return "Only owners and admins can change the expected fees.";
  if (err.code === "RATE_CARD_VERSION_ORDER") return `A new set of fees has to start after the current one${currentFrom ? ` (${currentFrom.slice(0, 10)})` : ""}. Choose a later date.`;
  return err.message?.trim() || "Could not save the fees. Try again.";
}

export const TYPE_LABEL: Record<FlagType, string> = {
  DELIVERY_FEE_ABOVE_RATE: "Delivery fee above your rate",
  COD_FEE_ABOVE_RATE: "COD fee above your rate",
  RETURN_FEE_ABOVE_RATE: "Return fee above your rate",
  DUPLICATE_RETURN_CHARGE: "Return charged twice",
};
export const typeLabel = (t: string) => (t in TYPE_LABEL ? TYPE_LABEL[t as FlagType] : t.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));

export const amountText = (n: number, currency: string) => `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Overcharges per currency, one line each. Currencies are never added together. */
export function currencyTotals(o: Pick<Overcharges, "totals">): { currencyCode: string; text: string }[] {
  return o.totals.byCurrency.map((c) => ({ currencyCode: c.currencyCode, text: `${amountText(c.overcharged, c.currencyCode)} over on ${c.flags.toLocaleString("en-US")} ${c.flags === 1 ? "parcel" : "parcels"}` }));
}

export type FlagRow = { id: string; parcel: string; order: string; region: string; type: string; expected: string; charged: string; difference: string; message: string };
/** One row per flag. An expected amount the server did not send is Unknown, never 0. */
export function flagRows(flags: OverchargeFlag[]): FlagRow[] {
  return flags.map((f) => ({
    id: f.id, parcel: f.trackingNumber ?? f.shipmentId, order: f.orderName ?? "No linked order", region: f.regionName ?? "Unknown region", type: typeLabel(f.type),
    expected: f.expected === null ? "Unknown" : amountText(f.expected, f.currencyCode), charged: amountText(f.charged, f.currencyCode), difference: `+${amountText(f.difference, f.currencyCode)}`, message: f.message,
  }));
}

/** What the check did and did not cover, so a clean list is never read as a clean bill. */
export function coverageText(o: Pick<Overcharges, "coverage">): string[] {
  const c = o.coverage;
  const out = [`${c.checked.toLocaleString("en-US")} of ${c.shipmentsRead.toLocaleString("en-US")} parcels were checked against your fees.`];
  const n = c.notChecked;
  if (n.noRateCard > 0) out.push(`${n.noRateCard.toLocaleString("en-US")} could not be checked because no fee is set for them.`);
  if (n.currencyUnknown > 0) out.push(`${n.currencyUnknown.toLocaleString("en-US")} could not be checked because the courier did not say which currency it charged in.`);
  if (n.currencyMismatch > 0) out.push(`${n.currencyMismatch.toLocaleString("en-US")} could not be checked because the courier charged in another currency than your fees.`);
  if (c.truncated) out.push("There are more parcels than one check reads. Pick a shorter period to check the rest.");
  return out;
}
