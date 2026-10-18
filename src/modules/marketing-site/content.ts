export type MarketingPage = {
  slug: string;
  eyebrow: string;
  title: string;
  description: string;
  summary: string;
  points: { title: string; body: string }[];
  faqs?: { question: string; answer: string }[];
};

export const productPages: MarketingPage[] = [
  {
    slug: "sales-changes",
    eyebrow: "Sales changes",
    title: "Understand what changed in Shopify sales.",
    description:
      "See product contributors, unit movement, discounts and refunds in a reconciled comparison.",
    summary:
      "See product contributors, unit movement, discounts and refunds in a reconciled comparison.",
    points: [
      {
        title: "Automatic Shopify evidence",
        body: "Metrico synchronizes Shopify records after installation. No CSV, product mapping or manual business-data entry is required.",
      },
      {
        title: "A practical next check",
        body: "Review the measured change, affected products and observation period before acting.",
      },
      {
        title: "Honest limits",
        body: "Sparse, stale and incomplete evidence are shown explicitly. Findings do not establish causation or guarantee results.",
      },
    ],
  },
  {
    slug: "variant-availability",
    eyebrow: "Variant availability",
    title: "Catch the missing sizes and colours.",
    description:
      "See availability gaps among variants with observed sales, even when total product stock is positive.",
    summary:
      "See availability gaps among variants with observed sales, even when total product stock is positive.",
    points: [
      {
        title: "Automatic Shopify evidence",
        body: "Metrico synchronizes Shopify records after installation. No CSV, product mapping or manual business-data entry is required.",
      },
      {
        title: "A practical next check",
        body: "Review the measured change, affected products and observation period before acting.",
      },
      {
        title: "Honest limits",
        body: "Sparse, stale and incomplete evidence are shown explicitly. Findings do not establish causation or guarantee results.",
      },
    ],
  },
  {
    slug: "refund-intelligence",
    eyebrow: "Refund intelligence",
    title: "Investigate unusual refund pressure.",
    description:
      "Compare product refund cohorts at matched ages without inventing return reasons.",
    summary:
      "Compare product refund cohorts at matched ages without inventing return reasons.",
    points: [
      {
        title: "Automatic Shopify evidence",
        body: "Metrico synchronizes Shopify records after installation. No CSV, product mapping or manual business-data entry is required.",
      },
      {
        title: "A practical next check",
        body: "Review the measured change, affected products and observation period before acting.",
      },
      {
        title: "Honest limits",
        body: "Sparse, stale and incomplete evidence are shown explicitly. Findings do not establish causation or guarantee results.",
      },
    ],
  },
  {
    slug: "discount-intelligence",
    eyebrow: "Discount intelligence",
    title: "Understand discount dependency.",
    description:
      "Review allocated discounts and realized product sales without requiring cost entry.",
    summary:
      "Review allocated discounts and realized product sales without requiring cost entry.",
    points: [
      {
        title: "Automatic Shopify evidence",
        body: "Metrico synchronizes Shopify records after installation. No CSV, product mapping or manual business-data entry is required.",
      },
      {
        title: "A practical next check",
        body: "Review the measured change, affected products and observation period before acting.",
      },
      {
        title: "Honest limits",
        body: "Sparse, stale and incomplete evidence are shown explicitly. Findings do not establish causation or guarantee results.",
      },
    ],
  },
  {
    slug: "basket-opportunities",
    eyebrow: "Basket opportunities",
    title: "Find products worth testing together.",
    description:
      "Use supported basket associations with minimum sample sizes and explicit limitations.",
    summary:
      "Use supported basket associations with minimum sample sizes and explicit limitations.",
    points: [
      {
        title: "Automatic Shopify evidence",
        body: "Metrico synchronizes Shopify records after installation. No CSV, product mapping or manual business-data entry is required.",
      },
      {
        title: "A practical next check",
        body: "Review the measured change, affected products and observation period before acting.",
      },
      {
        title: "Honest limits",
        body: "Sparse, stale and incomplete evidence are shown explicitly. Findings do not establish causation or guarantee results.",
      },
    ],
  },
  {
    slug: "inventory-intelligence",
    eyebrow: "Inventory intelligence",
    title: "Watch stock runway and slow movement.",
    description:
      "Use tracked Shopify availability, observed sales rates and inventory coverage. No supplier setup.",
    summary:
      "Use tracked Shopify availability, observed sales rates and inventory coverage. No supplier setup.",
    points: [
      {
        title: "Automatic Shopify evidence",
        body: "Metrico synchronizes Shopify records after installation. No CSV, product mapping or manual business-data entry is required.",
      },
      {
        title: "A practical next check",
        body: "Review the measured change, affected products and observation period before acting.",
      },
      {
        title: "Honest limits",
        body: "Sparse, stale and incomplete evidence are shown explicitly. Findings do not establish causation or guarantee results.",
      },
    ],
  },
];
export const integrationPages: MarketingPage[] = [
  {
    slug: "shopify",
    eyebrow: "Shopify",
    title: "Your store is the source.",
    description:
      "Automatic Shopify commerce intelligence without advertising connections.",
    summary:
      "Install through Shopify and let Metrico synchronize orders, refunds, products and tracked inventory.",
    points: [
      {
        title: "Start automatically",
        body: "Required installation permissions and billing are handled through Shopify.",
      },
      {
        title: "No analytical setup form",
        body: "Core insights require no cost entry, supplier information, CSV imports or ad accounts.",
      },
      {
        title: "Evidence before advice",
        body: "Each analysis reports its history, sample and data-coverage limits.",
      },
    ],
  },
];
export const useCasePages: MarketingPage[] = [];
export const comparisonPages: MarketingPage[] = [];
export const alternativePages: MarketingPage[] = [];
export const allCommercialPages = [
  ...productPages.map((p) => ({ ...p, path: `/product/${p.slug}` })),
  ...integrationPages.map((p) => ({ ...p, path: `/integrations/${p.slug}` })),
];
export function findPage(pages: MarketingPage[], slug: string) {
  return pages.find((page) => page.slug === slug);
}
