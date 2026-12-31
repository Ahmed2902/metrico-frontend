import type { ToolId } from "./search-tools";

export type SearchSlug = ToolId | "roas-vs-shopify-sales" | "cash-on-delivery-profit";
type Section = { h: string; p: string[]; list?: string[]; table?: { caption: string; rows: [string, string][] } };
export type SearchPageCopy = {
  metaTitle: string; description: string; keywords: string[]; eyebrow: string; short: string; title: string; intro: string;
  tool?: { fields: Record<string, { label: string; hint: string }>; figures: Record<string, { label: string; hint: string }> };
  sections: Section[];
};
export const TOOL_TEXT = {
  result: "Your result", example: "These are example numbers. Replace them with yours.", missing: "Check these boxes to see the result:", currency: "Currency", clear: "Clear the example", private: "Your numbers stay in your browser. Nothing you type is sent to us.", none: "None", units: "units", days: "days", example_label: "Example", related: "More free tools and guides",
  warnings: { noMargin: "Your costs leave no margin to pay for ads, so no ROAS makes this product profitable.", goalTooHigh: "Your profit goal is higher than what is left after costs, so no ROAS reaches it.", reorderNow: "Your stock is at or below this point: order now." },
  cta: { title: "See this for your whole store.", body: "Metrico works it out from your Shopify orders, costs and ad spend, and tells you what to review first. 14-day free trial for eligible stores.", button: "Install on Shopify" },
} as const;

export const SEARCH_PAGES: Record<SearchSlug, SearchPageCopy> = {
  "break-even-roas-calculator": {
    metaTitle: "Break-Even ROAS Calculator (with Cash on Delivery)", description: "Find the ROAS where your ads stop losing money. Enter your price and costs, and the share of orders delivered if you sell with cash on delivery. Free, no sign-up.", keywords: ["break-even ROAS", "break-even ROAS calculator", "target ROAS calculator", "minimum ROAS"],
    eyebrow: "Free calculator", short: "Break-even ROAS calculator", title: "Break-even ROAS calculator", intro: "Four numbers tell you the ROAS where your ads stop losing money, and the one that reaches your profit goal.",
    tool: {
      fields: { price: { label: "Average order value", hint: "After discounts, without tax" }, costs: { label: "All costs per delivered order, except ads", hint: "Product, courier, payment fees, packaging, and a share of returns" }, delivered: { label: "Orders delivered (%)", hint: "Use 100 if every customer pays online and keeps the order" }, goal: { label: "Profit goal (% of sales, optional)", hint: "What you want to keep after ads" } },
      figures: { platform: { label: "Break-even ROAS in your ad account", hint: "Ad platforms also count orders that are refused later" }, breakEven: { label: "Real break-even ROAS", hint: "On sales that are delivered and paid" }, maxCost: { label: "Most you can pay in ads for one order", hint: "For each order placed" }, goalRoas: { label: "ROAS to reach your goal", hint: "As your ad account shows it" } },
    },
    sections: [
      { h: "The formula", p: ["Break-even ROAS = 1 ÷ the share of each sale you keep after costs.", "If you sell for 600 and all costs except ads are 350, you keep 250. That is 41.7% of the sale, so you break even at 1 ÷ 0.417 = 2.4."] },
      { h: "Why a good ROAS for one store is a loss for another", p: ["A ROAS of 3 is a profit for a store that keeps 50% of each sale, and a loss for one that keeps 25%. Compare your ROAS with your own break-even, not with other stores."] },
      { h: "Why cash on delivery changes the number", p: ["Your ad account counts an order when it is placed. If 20 of 100 customers refuse the parcel, a fifth of the sales it reports were never paid. That is why the number to watch in the ad account is higher."] },
      { h: "What to do with it", p: [], list: ["Below break-even for several days: check the offer, the page and the price before you add budget.", "Just above: hold, and look for a cost you can lower.", "Well above, with stock to sell: this is where more budget can pay."] },
    ],
  },
  "refused-parcel-cost-calculator": {
    metaTitle: "Refused Parcel (RTO) Cost Calculator for COD Stores", description: "Work out what refused cash on delivery parcels cost you each month and on every delivered order, and what you save by refusing less. Free, no sign-up.", keywords: ["RTO cost calculator", "return to origin cost", "COD refusal cost", "refused parcels"],
    eyebrow: "Free calculator", short: "Cost of refused parcels calculator", title: "What do refused parcels cost you?", intro: "Every refused parcel is paid for by the orders that were accepted. See how much, each month and per order.",
    tool: {
      fields: { orders: { label: "Orders sent each month", hint: "All parcels handed to the courier" }, refused: { label: "Refused or returned (%)", hint: "Out of 100 parcels, how many come back" }, courier: { label: "Courier fee", hint: "What you pay to send one parcel" }, returnFee: { label: "Return fee", hint: "What you pay to get it back. Enter 0 if it is free" }, packaging: { label: "Packaging lost (optional)", hint: "For one refused parcel" }, damaged: { label: "Come back unsellable (%, optional)", hint: "Out of 100 returned parcels" }, productCost: { label: "Product cost (optional)", hint: "Counted only for the unsellable ones" } },
      figures: { month: { label: "Lost each month", hint: "On parcels that brought no sale" }, each: { label: "One refused parcel costs", hint: "Delivery, return, packaging and damage" }, perDelivered: { label: "Added to each delivered order", hint: "What your paying customers cover" }, saved: { label: "Saved each month with 5 points fewer refusals", hint: "For example from 20% to 15%" } },
    },
    sections: [
      { h: "What is counted, and what is not", p: ["The product goes back to your stock, so its cost is lost only when it comes back unsellable. The ad that brought the order is not included here, but you paid for it too: that is why refusals also raise the ROAS you need."] },
      { h: "Ways to have fewer refusals", p: [], list: ["Confirm the order by phone or message before you send it.", "Show the full amount to pay, with delivery, before the customer orders.", "Send quickly: the longer a parcel takes, the more people change their mind.", "Look at refusals by product and by area. A few of them often explain most of the loss.", "Offer a small benefit for paying online."] },
      { h: "Watch the rate by product and by area", p: ["One average hides a lot. A product with a clear photo problem or an area with slow delivery can lose money while the store as a whole looks fine."] },
    ],
  },
  "reorder-point-calculator": {
    metaTitle: "Reorder Point Calculator for Shopify Stores", description: "Know when to order more stock. Enter what you sold in 28 days, your supplier's lead time and a safety buffer to get your reorder point and days of cover.", keywords: ["reorder point calculator", "days of cover calculator", "safety stock", "inventory reorder"],
    eyebrow: "Free calculator", short: "Reorder point calculator", title: "Reorder point calculator", intro: "Find the stock level where you should order again, so new stock arrives before you run out.",
    tool: {
      fields: { sold: { label: "Units sold in the last 28 days", hint: "Leave out days when it was out of stock" }, lead: { label: "Lead time (days)", hint: "From placing the order to having it on the shelf" }, safety: { label: "Safety buffer (days)", hint: "Extra days for delays or a busy week" }, stock: { label: "Units in stock now", hint: "What you can sell today" }, incoming: { label: "Units on the way (optional)", hint: "Already ordered, not arrived yet" } },
      figures: { point: { label: "Order again when you have", hint: "In stock and on the way, together" }, cover: { label: "Your stock lasts", hint: "At the same pace of sales" }, left: { label: "Days until you should order", hint: "0 means now" }, daily: { label: "You sell each day", hint: "Average of the last 28 days" } },
    },
    sections: [
      { h: "The formula", p: ["Reorder point = units sold each day × (lead time + safety buffer), rounded up.", "Selling 65 units in 28 days is 2.3 a day. With a 14-day lead time and a 7-day buffer you need 21 days of stock, so order when you reach 49 units."] },
      { h: "How many safety days?", p: ["Seven days suits steady sales and a supplier who is on time. Use more if deliveries are often late, before a season, or when you are about to spend more on ads."] },
      { h: "Check stock before you raise a budget", p: ["More ads sell stock faster. If a product has 10 days of cover and its supplier needs 14, a bigger budget only brings the empty shelf closer, and you keep paying for clicks on something nobody can buy."] },
    ],
  },
  "roas-vs-shopify-sales": {
    metaTitle: "Why Your Ad ROAS Doesn't Match Your Shopify Sales", description: "Meta, TikTok and Google each report more sales than Shopify shows. Here are the five reasons, an example, and which number to use for each decision.", keywords: ["ROAS does not match Shopify", "Meta ROAS vs Shopify", "ad attribution difference", "blended ROAS"],
    eyebrow: "Guide", short: "Why ad ROAS doesn't match Shopify", title: "Why your ad ROAS doesn't match your Shopify sales", intro: "Add up the sales your ad platforms report and you often get more than your store sold. Nobody is lying: each one answers a different question.",
    sections: [
      { h: "Five reasons the numbers differ", p: [], list: ["Each platform counts for itself. A customer who saw a TikTok ad and clicked a Meta ad can be counted in full by both.", "They count sales some days after a click, and sometimes after someone only saw the ad. Shopify counts the order once, on the day it is placed.", "They count the order when it is placed. Cancelled, refunded or refused orders usually stay in their numbers.", "When tracking is blocked, platforms estimate part of the results.", "Days can start at different hours, and currencies can be converted differently."] },
      { h: "An example", p: ["One day, 100 orders of 600 each. Meta reports 55 of them and TikTok 60."], table: { caption: "Example: the same day in three places", rows: [["Sales in Shopify", "60,000"], ["Sales reported by Meta", "33,000"], ["Sales reported by TikTok", "36,000"], ["The two platforms together", "69,000"], ["Paid after 20 refused parcels", "48,000"]] } },
      { h: "Which number to use", p: [], list: ["Did the store make money? Use delivered sales, minus costs and all ad spend.", "Is advertising as a whole worth it? Divide all sales by all ad spend. It is called blended ROAS or MER, and no order is counted twice.", "Which campaign in one platform is better? The platform's own ROAS is fine for comparing campaigns inside it.", "Which platform is better? Do not compare their ROAS directly. Look at what changes in total sales when you spend more or less on one of them."] },
      { h: "A simple habit", p: ["Once a week, write down three numbers side by side: Shopify sales, total ad spend, and the sales each platform reports. When the gap suddenly changes, something changed in tracking, returns or the campaigns, and it is worth a look."] },
      { h: "How Metrico handles it", p: ["Metrico keeps Shopify sales and the platforms' own numbers apart and names the source of each one, so they are never added together by mistake."] },
    ],
  },
  "cash-on-delivery-profit": {
    metaTitle: "How to Work Out Real Profit on Cash on Delivery Orders", description: "A step-by-step way to find the real profit on COD orders: delivered sales, courier fees, refused parcels, collection fees and ads, with a worked example.", keywords: ["COD profit", "cash on delivery profit", "COD ecommerce Egypt", "how to calculate COD profit"],
    eyebrow: "Guide", short: "Real profit on cash on delivery orders", title: "How to work out your real profit on cash on delivery orders", intro: "With cash on delivery, an order is not a sale yet. These steps take you from the orders you see to the money you keep.",
    sections: [
      { h: "Step 1: start from delivered orders", p: ["Count only the orders that were accepted and paid. If you sent 100 orders of 600 and 20 were refused, your sales are 48,000, not 60,000."] },
      { h: "Step 2: take off what each delivered order costs", p: [], list: ["The product, including what you paid to bring it to you", "The courier's delivery fee, minus any delivery the customer paid", "The fee for collecting the cash, or the card fee", "Packaging, and anything else you spend on each order"] },
      { h: "Step 3: take off the refused parcels", p: ["You paid to send them and, with most couriers, to bring them back. Spread that over the delivered orders, because those are the ones that pay for it."] },
      { h: "Step 4: take off all your ads", p: ["Use all the money you spent, not only the part that brought delivered orders. You also paid for the clicks of people who refused the parcel."] },
      { h: "A worked example", p: ["100 orders of 600 each, 20 of them refused, and 150 spent on ads for each order."], table: { caption: "Example: 100 cash on delivery orders", rows: [["Sales delivered and paid", "48,000"], ["Delivery paid by customers", "4,000"], ["Product cost (220 each)", "−17,600"], ["Courier fees (65 each)", "−5,200"], ["Collection and packaging (25 each)", "−2,000"], ["Refused parcels (65 out, 40 back)", "−2,100"], ["Ads", "−15,000"], ["Left to pay salaries, rent and you", "10,100"]] } },
      { h: "Three mistakes that hide a loss", p: [], list: ["Counting sales on the day of the order, before anyone has paid.", "Leaving a missing product cost as zero. The profit looks better than it is.", "Looking only at the store average. One product with many refusals can use up the profit of the others."] },
    ],
  },
};
export const SEARCH_SLUGS = Object.keys(SEARCH_PAGES) as SearchSlug[];
