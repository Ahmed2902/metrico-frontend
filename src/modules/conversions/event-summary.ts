import type { SignalHealth } from "./SignalQualityPanel";

export const deliveryCategories = [
  { key: "received", label: "Received by platform" },
  { key: "waiting", label: "Waiting to send" },
  { key: "preview", label: "Preview only" },
  { key: "unsent", label: "Not sent" },
  { key: "failed", label: "Needs attention" },
] as const;
export type DeliveryCategory = typeof deliveryCategories[number]["key"];
export function summarizeEventDelivery(facts: SignalHealth["providers"][number]["facts"]) {
  const result: Record<DeliveryCategory, number> = { received: 0, waiting: 0, preview: 0, unsent: 0, failed: 0 };
  for (const fact of facts) {
    const total = Number.isFinite(fact.total) ? Math.max(0, Math.trunc(fact.total)) : 0;
    const category = fact.status === "DELIVERED" ? "received"
      : ["PENDING", "PROCESSING", "RETRY"].includes(fact.status) ? "waiting"
        : fact.status === "DEAD" ? "failed"
          : fact.status === "SKIPPED" && fact.reasonCode === "SHADOW_MODE" ? "preview" : "unsent";
    result[category] += total;
  }
  return { ...result, total: Object.values(result).reduce((sum, value) => sum + value, 0) };
}
export function eventActivity(provider: SignalHealth["providers"][number], commercePurchases: number) {
  return [
    { eventName: "PRODUCT_VIEW", label: "Product views" },
    { eventName: "ADD_TO_CART", label: "Added to cart" },
    { eventName: "BEGIN_CHECKOUT", label: "Checkout started" },
    { eventName: "PURCHASE", label: "Purchases" },
  ].map(event => ({ ...event,
    observed: event.eventName === "PURCHASE" ? commercePurchases : provider.funnel?.find(f => f.eventName === event.eventName)?.collected ?? 0,
    received: provider.facts.filter(f => f.eventName === event.eventName && f.status === "DELIVERED").reduce((sum, f) => sum + f.total, 0),
  }));
}
