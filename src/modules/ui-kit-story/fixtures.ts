import type { Metric, MetricGoodWhen, MetricSeriesPoint, MetricState } from "@/shared/design-system/kit";

/* Fixtures in the shape the backend returns (metric-shape.ts, AHM-315). `metric()` stands in for the backend serializer: it writes the change and the share
   the way the API does, so the components only ever render them. It is used by this story and its tests, never by a screen. */

const DAYS = Array.from({ length: 14 }, (_, i) => `2026-12-${String(2 + i).padStart(2, "0")}`);
const PREVIOUS_DAYS = Array.from({ length: 14 }, (_, i) => `2026-11-${String(18 + i).padStart(2, "0")}`);
const points = (dates: string[], values: (number | null)[]): MetricSeriesPoint[] => dates.map((date, i) => ({ date, value: values[i] ?? null }));
/** A smooth, repeatable curve around a base value. */
const curve = (base: number, wobble: number, phase = 0) => DAYS.map((_, i) => Math.round(base + Math.sin(i * 0.9 + phase) * wobble + i * wobble * 0.15));

export type MetricSpec = {
  value: number | null; previous?: number | null; goodWhen: MetricGoodWhen; state?: MetricState; knownValue?: number | null; sources?: string[];
  share?: number | null; coverage?: { known: number; total: number } | null; series?: { current: (number | null)[]; previous: (number | null)[] } | null;
};
export function metric(spec: MetricSpec): Metric {
  const previous = spec.previous ?? null;
  const change = spec.value === null || previous === null ? null : { absolute: Math.round((spec.value - previous) * 1e6) / 1e6, percent: previous === 0 ? null : Math.round(((spec.value - previous) / Math.abs(previous)) * 1e8) / 1e6 };
  return {
    value: spec.value, knownValue: spec.value === null ? (spec.knownValue ?? null) : null, state: spec.value === null ? "UNKNOWN" : (spec.state ?? "MEASURED"),
    previous, change, goodWhen: spec.goodWhen,
    series: spec.series ? { current: points(DAYS, spec.series.current), previous: points(PREVIOUS_DAYS, spec.series.previous) } : null,
    share: spec.share ?? null, sources: spec.sources ?? [], coverage: spec.coverage ?? null,
  };
}

export const money = (n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`;
export const count = (n: number) => Math.round(n).toLocaleString("en-US");
export const percent = (n: number) => `${Number(n.toFixed(1))}%`;

const revenueCurrent = curve(12_000, 2_400);
const revenuePrevious = curve(10_400, 2_000, 1.3);
export const FIXTURE = {
  /** Revenue: up is good. */
  netRevenue: metric({ value: 182_430, previous: 160_200, goodWhen: "up", sources: ["SHOPIFY"], series: { current: revenueCurrent, previous: revenuePrevious } }),
  /** Cost: up is bad (red), down is good (green). */
  adSpend: metric({ value: 41_280, previous: 36_000, goodWhen: "down", sources: ["META", "TIKTOK", "GOOGLE_ADS"], share: 22.6, series: { current: curve(2_900, 500, 0.4), previous: curve(2_500, 450, 2) } }),
  shippingCost: metric({ value: 15_650, previous: 17_100, goodWhen: "down", sources: ["BOSTA"], share: 8.6, series: { current: curve(1_100, 220, 2.2), previous: curve(1_200, 240, 0.7) } }),
  contribution: metric({ value: 38_900, previous: 31_400, goodWhen: "up", state: "ESTIMATED", sources: ["SHOPIFY", "META", "TIKTOK", "BOSTA", "MANUAL"], share: 21.3, series: { current: curve(2_700, 700, 1.1), previous: curve(2_200, 600, 0.2) } }),
  orders: metric({ value: 1_204, previous: 1_204, goodWhen: "up", sources: ["SHOPIFY"], series: { current: curve(86, 14), previous: curve(86, 14, 0.6) } }),
  /** A new store: no previous period, so no change and no "0%". */
  newStoreRevenue: metric({ value: 9_450, previous: null, goodWhen: "up", sources: ["SHOPIFY"], series: { current: curve(675, 120), previous: DAYS.map(() => null) } }),
  /** Not fully known: a null value, never 0. */
  paymentFees: metric({ value: null, knownValue: 4_200, previous: 6_100, goodWhen: "down", sources: ["SHOPIFY", "MANUAL"], coverage: { known: 8, total: 10 } }),
  unknownNothing: metric({ value: null, goodWhen: "down" }),
  /** Courier-only. */
  returnRate: metric({ value: 8.2, previous: 9.1, goodWhen: "down", state: "COURIER_CONFIRMED", sources: ["BOSTA"], series: { current: curve(8, 2, 0.3), previous: curve(9, 2, 1.7) } }),
  codCollected: metric({ value: 96_300, previous: 88_900, goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["BOSTA"], share: 52.8, series: { current: curve(6_800, 1_400, 0.8), previous: curve(6_200, 1_300, 1.9) } }),
  onTheRoad: metric({ value: 34_200, previous: 29_000, goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["BOSTA"] }),
  collectedNotPaid: metric({ value: 21_400, previous: 24_800, goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["BOSTA"] }),
  paidOut: metric({ value: 74_700, previous: 66_300, goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["BOSTA"] }),
  costCoverage: metric({ value: 80, previous: 70, goodWhen: "up", state: "MEASURED", coverage: { known: 8, total: 10 }, sources: ["SHOPIFY", "MANUAL"] }),
};

/** Parts of a whole. Seven outcomes: the kit shows six slices and groups the smallest into Other. */
export const OUTCOMES = [
  { key: "delivered", label: "Delivered", value: 842, share: 69.9, display: "842" },
  { key: "returned", label: "Returned", value: 98, share: 8.1, display: "98" },
  { key: "refused", label: "Refused", value: 71, share: 5.9, display: "71" },
  { key: "transit", label: "In transit", value: 120, share: 10, display: "120" },
  { key: "cancelled", label: "Cancelled", value: 40, share: 3.3, display: "40" },
  { key: "lost", label: "Lost", value: 18, share: 1.5, display: "18" },
  { key: "held", label: "On hold", value: 15, share: 1.3, display: "15" },
];

export const PRODUCTS = [
  { key: "linen-shirt", name: "Linen shirt", metric: metric({ value: 38_440, previous: 31_000, goodWhen: "up", share: 21.1, sources: ["SHOPIFY"], series: { current: curve(2_700, 600), previous: curve(2_200, 500, 1) } }), breakdown: [["Units sold", 124], ["Orders", 98]] },
  { key: "canvas-tote", name: "Canvas tote", metric: metric({ value: 17_600, previous: 19_200, goodWhen: "up", share: 9.6, sources: ["SHOPIFY"], series: { current: curve(1_250, 300, 0.5), previous: curve(1_370, 320, 1.4) } }), breakdown: [["Units sold", 88], ["Orders", 80]] },
  { key: "wool-scarf", name: "Wool scarf", metric: metric({ value: 12_300, previous: 12_300, goodWhen: "up", share: 6.7, sources: ["SHOPIFY"], series: { current: curve(880, 200, 1.1), previous: curve(880, 200, 0.3) } }), breakdown: [["Units sold", 41], ["Orders", 39]] },
  { key: "sun-hat", name: "Sun hat", metric: metric({ value: 9_880, previous: null, goodWhen: "up", share: 5.4, sources: ["SHOPIFY"], series: { current: curve(700, 150), previous: DAYS.map(() => null) } }), breakdown: [["Units sold", 52], ["Orders", 47]] },
  { key: "leather-belt", name: "Leather belt", metric: metric({ value: 7_240, previous: 8_100, goodWhen: "up", share: 4, sources: ["SHOPIFY"], series: { current: curve(520, 120, 2), previous: curve(580, 130, 0.9) } }), breakdown: [["Units sold", 29], ["Orders", 27]] },
  { key: "wallet", name: "Wallet", metric: metric({ value: null, goodWhen: "up", sources: ["SHOPIFY"] }), breakdown: [["Units sold", 19], ["Orders", 18]] },
  { key: "beanie", name: "Wool beanie", metric: metric({ value: 3_150, previous: 2_400, goodWhen: "up", share: 1.7, sources: ["SHOPIFY"], series: { current: curve(225, 60), previous: curve(170, 50, 1) } }), breakdown: [["Units sold", 21], ["Orders", 21]] },
] as const;

/** Shipments for the filter chips and row drawer. Counts are the backend's. */
export const SHIPMENT_CHIPS = [
  { id: "all", label: "All", count: 42 },
  { id: "stalled", label: "Stalled", count: 4 },
  { id: "delivered", label: "Delivered", count: 31 },
  { id: "returned", label: "Returned", count: 5 },
  { id: "lost", label: "Lost", count: null },
] as const;
export const SHIPMENTS = [
  { id: "#1048", status: "stalled", city: "Cairo", value: metric({ value: 1_850, previous: null, goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["BOSTA"], series: { current: curve(130, 40), previous: DAYS.map(() => null) } }) },
  { id: "#1051", status: "stalled", city: "Giza", value: metric({ value: 920, previous: 1_100, goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["BOSTA"], series: { current: curve(65, 20), previous: curve(78, 22, 1) } }) },
  { id: "#1033", status: "delivered", city: "Alexandria", value: metric({ value: 2_400, previous: 2_400, goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["BOSTA"], series: { current: curve(170, 40), previous: curve(170, 40, 0.5) } }) },
  { id: "#1029", status: "returned", city: "Delta", value: metric({ value: 1_150, previous: 900, goodWhen: "down", state: "COURIER_CONFIRMED", sources: ["BOSTA"], series: { current: curve(82, 25), previous: curve(64, 20, 1.2) } }) },
] as const;
