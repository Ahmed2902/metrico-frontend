import type { MemoryItem } from "./memory.api";

/** Sample entries for the demo. They are not saved anywhere. */
const at = (d: string) => `${d}T09:00:00.000Z`;
export const DEMO_MEMORY: MemoryItem[] = [
  { id: "m1", kind: "DECISION", title: "Raise the Linen Shirt price by 10%", body: "Margin was thin after the new supplier quote. Raising the price and watching orders for two weeks.", source: "USER", sourceClient: null, related: { type: "PRODUCT", id: null, label: "Linen Shirt" }, occurredOn: "2026-11-24", followUpOn: "2026-12-08", archived: false, createdAt: at("2026-11-24"), updatedAt: at("2026-11-24") },
  { id: "m2", kind: "PREFERENCE", title: "Never discount below 25% margin", body: "Any promotion that takes a product under a 25% margin should be flagged, not suggested.", source: "AI", sourceClient: "Claude", related: null, occurredOn: "2026-11-18", followUpOn: null, archived: false, createdAt: at("2026-11-18"), updatedAt: at("2026-11-18") },
  { id: "m3", kind: "FACT", title: "Main supplier lead time is 21 days", body: "Orders to the main supplier take about three weeks to arrive, longer around holidays.", source: "USER", sourceClient: null, related: null, occurredOn: "2026-11-02", followUpOn: null, archived: false, createdAt: at("2026-11-02"), updatedAt: at("2026-11-02") },
  { id: "m4", kind: "OUTCOME", title: "Result: free shipping over 800", body: "Average order value went up about 9% in the two weeks after the free shipping threshold started. Kept it.", source: "USER", sourceClient: null, related: { type: "OTHER", id: null, label: "Free shipping offer" }, occurredOn: "2026-10-30", followUpOn: null, archived: false, createdAt: at("2026-10-30"), updatedAt: at("2026-10-30") },
  { id: "m5", kind: "NOTE", title: "Ramadan campaign ideas", body: "Gift bundles and early-bird pricing. Check stock before launching.", source: "USER", sourceClient: null, related: { type: "CAMPAIGN", id: null, label: "Ramadan" }, occurredOn: "2026-10-12", followUpOn: null, archived: true, createdAt: at("2026-10-12"), updatedAt: at("2026-10-12") },
];
