import { courierFeesOf, recognised, revenueOf } from "./aggregate";
import type { Finding } from "./types";
import type { DemoWorld } from "./world";

/** Deterministic findings with evidence. Advice only; nothing here acts on an external platform. */
export function buildAdvisor(w: DemoWorld): Finding[] {
  const bosta = w.scenario === "bosta";
  const last30 = { from: new Date(Date.parse(w.today) - 29 * 86_400_000).toISOString().slice(0, 10), to: w.today };
  const fatigued = w.creatives.filter((c) => c.frequency >= 3.5 && c.ctrChangePct <= -25);
  const list: Finding[] = [
    {
      id: "fatigue", area: "ads", severity: "high",
      title: `${fatigued.length} creatives look fatigued`,
      evidence: `${fatigued.map((c) => c.name).join(", ")}: frequency above 3.5 and click-through down 25% or more.`,
      suggestion: "Move budget toward the creatives that are still improving, and refresh these.",
    },
    { id: "stock", area: "products", severity: "medium", title: "Sun hat and Wool scarf are close to selling out", evidence: "Under 15 units left against the last 30 days of sales.", suggestion: "Reorder now: supplier lead time is 14 to 21 days." },
    { id: "tracking", area: "tracking", severity: "medium", title: "TikTok purchase events are failing more than other platforms", evidence: "7% of TikTok events failed to deliver, against 2% on Meta.", suggestion: "Check the TikTok pixel connection in Connections." },
    { id: "unknown-stock", area: "products", severity: "low", title: "Silk scarf has no tracked inventory", evidence: "Stock is Unknown, so days of cover cannot be calculated.", suggestion: "Turn on inventory tracking in Shopify for this product." },
  ];
  if (bosta) {
    list.push(
      { id: "refusals", area: "orders", severity: "high", title: "Refusals on cash-on-delivery orders are above 9%", evidence: `Courier-confirmed: ${recognised(w, last30).length} delivered orders and a refusal rate well above prepaid orders. Bosta fees were ${courierFeesOf(w, last30).toLocaleString("en-US")} EGP.`, suggestion: "Consider a confirmation call before dispatch for large COD orders." },
      { id: "bosta-unverified", area: "connections", severity: "low", title: "Bosta data is Unverified", evidence: "Responses are built from the public docs; no test account has confirmed them.", suggestion: "Treat courier numbers as provisional until verified." },
    );
  } else {
    list.push(
      { id: "connect-courier", area: "connections", severity: "high", title: "Delivery and refusal rates are hidden until a courier is connected", evidence: `Revenue of ${revenueOf(w, last30).toLocaleString("en-US")} EGP is Assumed delivered; Shopify cannot tell us what customers refused.`, suggestion: "Connect a courier to replace the assumption with confirmed outcomes." },
      { id: "shipping-rule", area: "money", severity: "medium", title: "Shipping cost uses the Shopify shipping charge", evidence: "Shipping profit or loss is zero by definition with this source.", suggestion: "Switch to a merchant rule per governorate for a closer estimate." },
    );
  }
  return list;
}
