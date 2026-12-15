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

/* The Money statement shown one line at a time. A cost Metrico does not have yet is Unknown, the total of what is known reads "At least", and a profit that depends on it stays Unknown. */
export type CycleLine = { id: string; label: string; value: string; note?: string; tone: "plain" | "unknown" | "partial" };
export const STATEMENT_CYCLE: CycleLine[] = [
  { id: "net", label: "Net revenue", value: "$64,200", tone: "plain" },
  { id: "cogs", label: "Cost of goods", value: "−$27,900", tone: "plain" },
  { id: "ads", label: "Ad spend", value: "−$12,400", tone: "plain" },
  { id: "shipping", label: "Shipping", value: "−$5,300", tone: "plain" },
  { id: "fees", label: "Payment fees", value: "Unknown", note: "No fee rule set yet", tone: "unknown" },
  { id: "costs", label: "Costs so far", value: "At least $45,600", note: "Payment fees are not counted yet", tone: "partial" },
  { id: "profit", label: "Contribution after ads", value: "Unknown", note: "Shown once payment fees are known", tone: "unknown" },
];

/* Recommendations arriving one after another. */
export type TimelineItem = { id: string; chip: string; tone: "amber" | "blue" | "green" | "purple"; title: string; detail: string; time: string; icon: "stock" | "ads" | "growth" | "cost" };
export const SAMPLE_TIMELINE: TimelineItem[] = [
  { id: "restock", chip: "Restock now", tone: "amber", title: "Linen shirt", detail: "3 days of cover left, and its ads are still running", time: "09:12", icon: "stock" },
  { id: "budget", chip: "Review budget", tone: "blue", title: "Prospecting · Meta Ads", detail: "ROAS as reported by Meta is below your other campaigns", time: "09:14", icon: "ads" },
  { id: "scale", chip: "Room to scale", tone: "green", title: "Retargeting · TikTok Ads", detail: "Reported ROAS is the strongest of your three channels", time: "09:21", icon: "growth" },
  { id: "cost", chip: "Add a cost", tone: "purple", title: "2 products have no cost yet", detail: "Their margin stays Unknown until a cost is added", time: "09:30", icon: "cost" },
];

/* The assistant conversation. The tool name is a real read-only Metrico MCP tool. */
export const MCP_PROMPT = "What did I really make last week, after ads?";
export const MCP_TOOL = "metrico_get_money_summary";
export const MCP_ANSWER = [
  "Last week, before payment fees:",
  "Net revenue      $41,200",
  "Cost of goods   −$18,150",
  "Ad spend         −$9,800",
  "Shipping         −$3,550",
  "That leaves $9,700 before payment fees.",
  "Payment fees are Unknown (no fee rule yet), so I can't give a final profit.",
] as const;

export const MCP_TOOLS = [
  { chip: "Money", tone: "green", name: "metrico_get_money_summary", reads: "Revenue, costs and contribution" },
  { chip: "Ads", tone: "blue", name: "metrico_get_ads", reads: "Spend and results per campaign" },
  { chip: "Stock", tone: "amber", name: "metrico_get_inventory", reads: "Days of cover and restock" },
  { chip: "Storefront", tone: "purple", name: "metrico_get_storefront", reads: "Sessions, funnels and devices" },
] as const;
