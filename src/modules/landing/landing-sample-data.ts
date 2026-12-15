/* Sample data for the landing page mockups. Every number here is made up for illustration and every mockup that shows them says "Sample data".
   The two headline figures (net revenue and contribution after ads) are the ones the interactive demo already uses. */

export const SAMPLE_LABEL = "Sample data";

export type StatementRow = { id: string; label: string; amount: number; kind: "plus" | "minus" | "total"; source: string };

/* Net revenue 182,430 less 80,100 + 41,280 + 15,650 + 6,500 = 38,900 contribution after ads. */
export const SAMPLE_STATEMENT: StatementRow[] = [
  { id: "gross", label: "Gross sales", amount: 198200, kind: "plus", source: "Shopify" },
  { id: "discounts", label: "Discounts", amount: -9870, kind: "minus", source: "Shopify" },
  { id: "refunds", label: "Refunds and returns", amount: -5900, kind: "minus", source: "Shopify" },
  { id: "net", label: "Net revenue", amount: 182430, kind: "total", source: "Shopify" },
  { id: "cogs", label: "Cost of goods", amount: -80100, kind: "minus", source: "Your costs" },
  { id: "ads", label: "Ad spend", amount: -41280, kind: "minus", source: "Meta, TikTok, Google Ads (Beta)" },
  { id: "shipping", label: "Shipping", amount: -15650, kind: "minus", source: "Shopify shipping charge" },
  { id: "fees", label: "Payment fees", amount: -6500, kind: "minus", source: "Reported by gateway · Unverified" },
  { id: "contribution", label: "Contribution after ads", amount: 38900, kind: "total", source: "Calculated" },
];

export const sampleMoney = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US")}`;

export const SAMPLE_STOCK = [
  { name: "Linen shirt", onHand: 18, coverDays: 3, status: "Restock now", tone: "warn" },
  { name: "Wool beanie", onHand: 9, coverDays: 4, status: "Restock now", tone: "warn" },
  { name: "Everyday mug", onHand: 62, coverDays: 22, status: "Healthy", tone: "ok" },
  { name: "Canvas tote", onHand: 140, coverDays: 41, status: "Healthy", tone: "ok" },
] as const;

export const SAMPLE_CAMPAIGNS = [
  { channel: "meta", provider: "meta", channelName: "Meta Ads", name: "Prospecting · Broad", spend: 6120, roas: "2.1×", suggestion: "Review budget" },
  { channel: "tiktok", provider: "tiktok", channelName: "TikTok Ads", name: "Retargeting · 14 days", spend: 3480, roas: "4.3×", suggestion: "Room to scale" },
  { channel: "google", provider: "google-ads", channelName: "Google Ads (Beta)", name: "Search · Brand", spend: 1900, roas: "5.6×", suggestion: "Keep as is" },
] as const;

export const SAMPLE_FUNNEL = [
  { label: "Sessions", value: 12400 },
  { label: "Viewed a product", value: 7900 },
  { label: "Added to cart", value: 1650 },
  { label: "Started checkout", value: 820 },
  { label: "Linked to a Shopify order", value: 410 },
] as const;

export const SAMPLE_DEVICES = [
  { label: "Mobile", share: 68 },
  { label: "Desktop", share: 28 },
  { label: "Tablet", share: 4 },
] as const;

/* Money by stage. Sample numbers; a source that is not connected says so, and an amount that is only partly known reads "At least". */
export const SAMPLE_STAGES = [
  { id: "sales", label: "Shopify sales", value: "$182,430", note: "Orders placed, net of discounts and refunds", beta: false, muted: false },
  { id: "costs", label: "After costs", value: "$38,900", note: "Contribution after ads", beta: false, muted: false },
  { id: "courier", label: "Courier cash · Bosta", value: "At least $21,400", note: "COD collected, minus the COD fee", beta: true, muted: false },
  { id: "gateway", label: "Gateway cash · Paymob, Kashier", value: "Not connected", note: "Matched to Shopify orders by exact order number only", beta: true, muted: true },
] as const;
