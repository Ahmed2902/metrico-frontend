export type Decision = "SCALE" | "HOLD" | "REDUCE" | "PAUSE";

export type ProductRow = {
  id: string;
  title: string;
  variant: string;
  sku: string;
  inventory: number;
  onHand: number;
  incoming: number;
  committed: number;
  velocity: number;
  coverDays: number;
  revenue30d: string;
  locations: number;
  decision: Decision;
};

export const products: ProductRow[] = [
  { id: "classic-hoodie", title: "Classic Hoodie", variant: "Black / XL", sku: "HOOD-BLK-XL", inventory: 37, onHand: 44, incoming: 0, committed: 7, velocity: 14.2, coverDays: 3, revenue30d: "EGP 38.4k", locations: 2, decision: "PAUSE" },
  { id: "linen-shirt", title: "Linen Shirt", variant: "White / L", sku: "SHRT-WHT-L", inventory: 143, onHand: 149, incoming: 36, committed: 6, velocity: 3.1, coverDays: 46, revenue30d: "EGP 21.7k", locations: 2, decision: "SCALE" },
  { id: "running-shoe", title: "Running Shoe", variant: "Gray / 44", sku: "RUN-GRY-44", inventory: 82, onHand: 88, incoming: 0, committed: 6, velocity: 9.3, coverDays: 9, revenue30d: "EGP 31.2k", locations: 1, decision: "REDUCE" },
  { id: "everyday-tee", title: "Everyday Tee", variant: "Sand / M", sku: "TEE-SND-M", inventory: 96, onHand: 101, incoming: 24, committed: 5, velocity: 4.0, coverDays: 24, revenue30d: "EGP 16.9k", locations: 2, decision: "HOLD" },
  { id: "canvas-tote", title: "Canvas Tote", variant: "Natural", sku: "TOTE-NAT", inventory: 212, onHand: 214, incoming: 0, committed: 2, velocity: 2.9, coverDays: 73, revenue30d: "EGP 9.8k", locations: 1, decision: "SCALE" },
];

export const activity = [
  { time: "14:04", title: "Inventory changed", detail: "Classic Hoodie / Black XL · 51 → 37 available" },
  { time: "13:58", title: "Order imported", detail: "2 × Running Shoe / Gray 44" },
  { time: "13:46", title: "Inventory reconciliation", detail: "12 variants updated across 2 Shopify locations" },
  { time: "13:20", title: "Refund imported", detail: "Everyday Tee / Sand M · 1 unit" },
];
