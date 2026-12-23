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

/* The assistant conversation. The tool name is a real read-only Metrico MCP tool. */
export const MCP_PROMPT = "What did I really make last week, after ads?";
export const MCP_TOOL = "metrico_get_money_summary";
export const MCP_REPLY = {
  intro: "Last week, after ads and costs:",
  rows: [["Net revenue", "$41,200"], ["Cost of goods", "−$18,150"], ["Ad spend", "−$9,800"], ["Shipping", "−$3,550"], ["Payment fees", "−$1,350"]],
  outro: "That leaves $8,350 for the week.",
} as const;
/** The same answer as plain lines, for the transcript read by assistive technology. */
export const MCP_ANSWER = [MCP_REPLY.intro, ...MCP_REPLY.rows.map(([label, value]) => `${label} ${value}`), MCP_REPLY.outro];

export const MCP_TOOLS = [
  { chip: "Money", tone: "neutral", name: "metrico_get_money_summary", reads: "Revenue, costs and contribution" },
  { chip: "Ads", tone: "neutral", name: "metrico_get_ads", reads: "Spend and results per campaign" },
  { chip: "Stock", tone: "neutral", name: "metrico_get_inventory", reads: "Days of cover and restock" },
  { chip: "Storefront", tone: "neutral", name: "metrico_get_storefront", reads: "Sessions, funnels and devices" },
] as const;

export const DEMO_TABS = [
  { id: "money", label: "Money" },
  { id: "ads", label: "Ads" },
  { id: "stock", label: "Stock" },
  { id: "visitors", label: "Visitors" },
  { id: "assistant", label: "Assistant" },
] as const;
export type DemoTabId = (typeof DEMO_TABS)[number]["id"];

