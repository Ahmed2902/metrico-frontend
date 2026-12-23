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
  { id: "ads", label: "Ad spend", amount: -41280, kind: "minus", source: "Meta, TikTok, Google Ads" },
  { id: "shipping", label: "Shipping", amount: -15650, kind: "minus", source: "Shopify shipping charge" },
  { id: "fees", label: "Payment fees", amount: -6500, kind: "minus", source: "Reported by gateway" },
  { id: "contribution", label: "Contribution after ads", amount: 38900, kind: "total", source: "Calculated" },
];

export const sampleMoney = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US")}`;

/* The Money statement shown one line at a time. Sample numbers. */
export type CycleLine = { id: string; label: string; value: string; note?: string; tone: "plain" | "total" };
export const STATEMENT_CYCLE: CycleLine[] = [
  { id: "net", label: "Net revenue", value: "$64,200", tone: "plain" },
  { id: "cogs", label: "Cost of goods", value: "−$27,900", tone: "plain" },
  { id: "ads", label: "Ad spend", value: "−$12,400", tone: "plain" },
  { id: "shipping", label: "Shipping", value: "−$5,300", tone: "plain" },
  { id: "fees", label: "Payment fees", value: "−$2,100", note: "Reported by your gateway", tone: "plain" },
  { id: "costs", label: "Total costs", value: "−$47,700", tone: "plain" },
  { id: "profit", label: "Contribution after ads", value: "$16,500", tone: "total" },
];

/* Recommendations arriving one after another. */
export type TimelineItem = { id: string; chip: string; tone: "amber" | "neutral" | "green"; title: string; detail: string; time: string; icon: "stock" | "ads" | "growth" | "cost" };
export const SAMPLE_TIMELINE: TimelineItem[] = [
  { id: "restock", chip: "Restock now", tone: "amber", title: "Linen shirt", detail: "3 days of cover left, and its ads are still running", time: "09:12", icon: "stock" },
  { id: "budget", chip: "Review budget", tone: "neutral", title: "Prospecting · Meta Ads", detail: "ROAS as reported by Meta is below your other campaigns", time: "09:14", icon: "ads" },
  { id: "scale", chip: "Room to scale", tone: "green", title: "Retargeting · TikTok Ads", detail: "Reported ROAS is the strongest of your three channels", time: "09:21", icon: "growth" },
  { id: "cost", chip: "Add a cost", tone: "neutral", title: "2 products have no cost yet", detail: "Their margin stays Unknown until a cost is added", time: "09:30", icon: "cost" },
];

/* The small pictures in the three feature cards. Shares are of the first row. */
export const SAMPLE_STAGES = [
  { label: "Shopify sales", value: "$182,430", share: 100 },
  { label: "After costs and ads", value: "$38,900", share: 21.3, tone: "green" },
  { label: "Courier cash received", value: "$96,700", share: 53 },
  { label: "Card payments received", value: "$54,700", share: 30 },
] as const;
export const SAMPLE_FUNNEL = [
  { label: "Visited", value: "12,400", share: 100 },
  { label: "Viewed a product", value: "7,192", share: 58 },
  { label: "Added to cart", value: "1,488", share: 12 },
  { label: "Ordered", value: "372", share: 3, tone: "green" },
] as const;
export const SAMPLE_CAMPAIGNS = [
  { name: "Retargeting", spend: "$4,100", step: "Room to scale", tone: "green" },
  { name: "Prospecting", spend: "$9,650", step: "Review budget", tone: "amber" },
  { name: "Linen launch", spend: "$2,300", step: "Keep as is", tone: "neutral" },
] as const;

/* The assistant's four answers. 41,200 less 18,150 + 9,800 + 3,550 + 1,350 leaves 8,350. 38 refused parcels at $6 each, there and back, is $228. */
export const ASK_MONEY = {
  net: "$41,200", left: "$8,350",
  parts: [
    { id: "cogs", label: "Cost of goods", amount: 18150, value: "−$18,150" },
    { id: "ads", label: "Ad spend", amount: 9800, value: "−$9,800" },
    { id: "shipping", label: "Shipping", amount: 3550, value: "−$3,550" },
    { id: "fees", label: "Payment fees", amount: 1350, value: "−$1,350" },
    { id: "kept", label: "What you keep", amount: 8350, value: "$8,350" },
  ],
} as const;
export const ASK_PARCELS = { sent: 240, refused: 38, cost: "$228" } as const;
export const ASK_ADS = {
  breakEven: 2.4, scale: 5,
  rows: [
    { name: "Prospecting", channel: "Meta Ads", spend: "$9,650", roas: 1.6, tone: "low" },
    { name: "Retargeting", channel: "TikTok Ads", spend: "$4,100", roas: 4.1, tone: "good" },
    { name: "Brand search", channel: "Google Ads", spend: "$2,300", roas: 3.4, tone: "good" },
  ],
} as const;
export const ASK_STOCK = [
  { name: "Linen shirt", note: "9 a day, 27 left", days: 3, tone: "low" },
  { name: "Canvas tote", note: "4 a day, 44 left", days: 11, tone: "good" },
  { name: "Leather belt", note: "2 a day, 52 left", days: 26, tone: "good" },
] as const;

export const DEMO_TABS = [
  { id: "money", label: "Money" },
  { id: "ads", label: "Ads" },
  { id: "stock", label: "Stock" },
  { id: "visitors", label: "Visitors" },
  { id: "assistant", label: "Assistant" },
] as const;
export type DemoTabId = (typeof DEMO_TABS)[number]["id"];

