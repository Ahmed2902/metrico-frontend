import type { CalculatorField } from "./profit-calculator";

type Copy = {
  eyebrow: string; title: string; intro: string; example: string; currency: string; reset: string;
  groups: { title: string; fields: CalculatorField[] }[];
  fields: Record<CalculatorField, { label: string; hint: string }>;
  resultTitle: string; perPlaced: string; perPlacedHint: string; breakEven: string; breakEvenHint: string; platform: string; platformHint: string; perDelivered: string; perDeliveredHint: string;
  afterAds: string; afterAdsHint: string; none: string; noMargin: string; missing: string; notCounted: string; lossNote: (amount: string) => string;
  tableTitle: string; rows: Record<"placed" | "delivered" | "refused" | "sales" | "shippingCharged" | "productCost" | "shippingCost" | "paymentFees" | "otherCosts" | "returnLoss" | "contribution", string>;
  how: { title: string; items: { q: string; a: string }[] };
  cta: { title: string; body: string; button: string };
  private: string;
};

export const COPY: Copy = {
  eyebrow: "Free calculator",
  title: "What do you really make on an order?",
  intro: "Type in one product. See your profit per order after refused parcels, and the ROAS your ads must reach before they make money.",
  example: "These are example numbers. Replace them with yours.",
  currency: "Currency", reset: "Clear the example",
  groups: [
    { title: "The product", fields: ["price", "productCost"] },
    { title: "Delivery", fields: ["shippingCost", "shippingCharged", "deliveryRate", "returnFee"] },
    { title: "Fees and ads", fields: ["paymentFee", "otherCost", "adCost"] },
  ],
  fields: {
    price: { label: "Selling price", hint: "After any discount, without tax" },
    productCost: { label: "Product cost", hint: "What one unit costs you" },
    shippingCost: { label: "Courier fee", hint: "What you pay to send one order" },
    shippingCharged: { label: "Delivery paid by the customer", hint: "Leave empty if delivery is free" },
    deliveryRate: { label: "Orders delivered (%)", hint: "Out of 100 orders sent, how many are accepted and paid" },
    returnFee: { label: "Return fee", hint: "What the courier charges when a parcel is refused" },
    paymentFee: { label: "Cash on delivery or card fee", hint: "For one delivered order" },
    otherCost: { label: "Packaging and other costs", hint: "For one delivered order" },
    adCost: { label: "Ad cost for one order (optional)", hint: "Your ad spend divided by the orders it brought" },
  },
  resultTitle: "Your result",
  perPlaced: "Most you can pay in ads for one order", perPlacedHint: "Above this, the order loses money",
  breakEven: "Break-even ROAS", breakEvenHint: "On sales that are delivered and paid",
  platform: "ROAS your ad account must show", platformHint: "Ad platforms also count orders that are refused later",
  perDelivered: "Profit on a delivered order, before ads", perDeliveredHint: "With its share of the refused parcels",
  afterAds: "Profit on each order placed, after ads", afterAdsHint: "Delivered and refused orders together",
  none: "None", noMargin: "These costs leave no margin to pay for ads, so no ROAS makes this product profitable. Change the price, the costs or the delivery rate.",
  missing: "Fill in to see the result:", notCounted: "Empty, so not counted. Your real profit is lower:",
  lossNote: (a) => `Refused parcels cost you ${a} on every order that is delivered.`,
  tableTitle: "What happens to 100 orders",
  rows: { placed: "Orders placed", delivered: "Delivered and paid", refused: "Refused", sales: "Sales", shippingCharged: "Delivery paid by customers", productCost: "Product cost", shippingCost: "Courier fees", paymentFees: "Cash on delivery or card fees", otherCosts: "Packaging and other costs", returnLoss: "Lost on refused parcels", contribution: "Left to pay for ads and profit" },
  how: { title: "How it is worked out", items: [
    { q: "What is break-even ROAS?", a: "ROAS is sales divided by ad spend. Break-even ROAS is the point where the profit on those sales exactly pays for the ads. It is 1 divided by the share of each sale you keep after costs. If you keep 25% of a sale, you break even at a ROAS of 4." },
    { q: "Why are there two ROAS numbers?", a: "An ad platform counts an order when it is placed. With cash on delivery, some of those orders are refused and never paid. So the number in your ad account has to be higher than your real break-even." },
    { q: "What does a refused parcel cost?", a: "You pay the courier to send it and again to bring it back, and you sell nothing. The product returns to your stock, so its cost is not counted as lost. If it comes back damaged, your loss is bigger than shown here." },
    { q: "What is not included?", a: "Tax, salaries, rent and other monthly costs. The profit here is what each order leaves to pay for them." },
  ] },
  cta: { title: "Get this for every product, from your real orders.", body: "Metrico reads your Shopify orders, costs and ad spend, and works out the break-even for you. 14-day free trial for eligible stores.", button: "Install on Shopify" },
  private: "Your numbers stay in your browser. Nothing you type is sent to us.",
};
