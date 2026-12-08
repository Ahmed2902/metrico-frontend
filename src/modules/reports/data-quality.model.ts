import { guardMoney } from "@/shared/lib/money-access";
import type { DqArea, DqItem, DqSeverity, DqUnit } from "./data-quality.api";

/* Words and routes for the central data quality list. Pure functions. */

export const AREA_LABEL: Record<DqArea, string> = { COSTS: "Costs", PAYMENT_FEES: "Payment fees", SHIPPING: "Shipping cost", SYNC: "Data sync", FX: "Currency conversion", ADVERTISING: "Advertising", DELIVERY: "Delivery", REGIONS: "Regions" };
export const SEVERITY: Record<DqSeverity, { label: string; tone: "danger" | "warning" | "neutral" }> = { CRITICAL: { label: "Critical", tone: "danger" }, WARNING: { label: "Needs attention", tone: "warning" }, INFO: { label: "For your information", tone: "neutral" } };
export const SCORE_FORMULA = "Each area starts at 100, loses 40 for each critical item and 20 for each warning. Information items do not change it. The overall score is the average of the areas that could be checked.";

/** The app route for a fix path from the backend. Paths the app no longer has are mapped to where that screen lives now. */
export function fixHref(path: string): string {
  const [route, query = ""] = path.split("?");
  const q = new URLSearchParams(query);
  if (route === "/app/delivery" || route.startsWith("/app/delivery/")) return "/app/orders?tab=delivery";
  if (route === "/app/settings" && q.get("tab") === "integrations") return "/app/integrations";
  return path;
}

const UNIT: Record<DqUnit, [string, string]> = { orders: ["order", "orders"], units: ["unit", "units"], shipments: ["shipment", "shipments"], integrations: ["connection", "connections"], currencies: ["currency", "currencies"] };
/** "25 orders", or nothing when the count is not known. */
export function countText(i: Pick<DqItem, "count" | "unit">): string | null {
  if (i.count === null) return null;
  const n = i.count.toLocaleString("en-US");
  const u = i.unit ? UNIT[i.unit][i.count === 1 ? 0 : 1] : "";
  return `${n}${u ? ` ${u}` : ""}`;
}
/** Money at stake: the amount when known, Unknown otherwise (never 0). */
export const moneyText = guardMoney((m: DqItem["moneyAffected"]) => (m === null ? "Unknown" : `${m.currencyCode} ${m.amount.toLocaleString("en-US", { maximumFractionDigits: Math.abs(m.amount) < 100 ? 2 : 0 })}`));

export const scoreTone = (s: number | null): "success" | "warning" | "danger" => (s === null || s >= 80 ? "success" : s >= 50 ? "warning" : "danger");
export const scoreText = (s: number | null) => (s === null ? "Unknown" : String(s));
export const itemsOfArea = (items: DqItem[], area: DqArea) => items.filter((i) => i.area === area);
