/* Sample data for the landing page. Everything that shows it says "Sample data". */

export const SAMPLE_LABEL = "Sample data";

/* The month on the Home picture in the hero (public/demo/home-desktop.webp), in the demo store's own amounts. When the pictures are captured again, bring these along:
   net sales, product cost, ad spend, shipping after what customers paid for it, and everything else. What is left is the net profit on that picture. */
export const MONEY_STORY = {
  currency: "EGP",
  sold: 206_915,
  costs: [
    { id: "products", label: "Your products", amount: 79_432 },
    { id: "ads", label: "Ads", amount: 80_451 },
    { id: "shipping", label: "Shipping, after what customers paid", amount: 7_815 },
    { id: "rest", label: "Fees, returns, salaries and the rest", amount: 14_380 },
  ],
} as const;
export const storyKept = () => MONEY_STORY.sold - MONEY_STORY.costs.reduce((sum, c) => sum + c.amount, 0);
/** What was kept as a share of what was sold, to one decimal. */
export const storyShare = () => Math.round((storyKept() / MONEY_STORY.sold) * 1000) / 10;

/* The other answers in the assistant section, from the same demo store and the same month. */
/** Parcels that finished, how many of them came back, and what the courier charged for those. */
export const ASK_PARCELS = { finished: 388, back: 41, cost: 4_038 } as const;
export const ASK_ADS = {
  breakEven: 1.99, scale: 6,
  rows: [
    { name: "Prospecting, new customers", channel: "Meta Ads", spend: 12_725, roas: 0, tone: "low" },
    { name: "Retargeting, past visitors", channel: "Meta Ads", spend: 34_825, roas: 0.86, tone: "low" },
    { name: "Prospecting, best sellers", channel: "TikTok Ads", spend: 12_376, roas: 5, tone: "good" },
  ],
} as const;
export const ASK_STOCK = {
  scale: 40,
  rows: [
    { name: "Denim jacket", left: 1, days: 1, tone: "low" },
    { name: "Linen shirt", left: 25, days: 15, tone: "low" },
    { name: "Silk tie", left: 150, days: 33, tone: "good" },
  ],
} as const;

export const DEMO_TABS = [
  { id: "money", label: "Money" },
  { id: "ads", label: "Ads" },
  { id: "stock", label: "Stock" },
  { id: "delivery", label: "Delivery" },
  { id: "visitors", label: "Visitors" },
] as const;
export type DemoTabId = (typeof DEMO_TABS)[number]["id"];
