import type { CommercialPage } from "./types";

type Competitor = {
  slug: string;
  name: string;
  focus: string;
  strideContrast: string;
  chooseThemWhen: string;
  chooseStrideWhen: string;
  evidenceNote: string;
};

const competitors: Competitor[] = [
  {
    slug: "triple-whale",
    name: "Triple Whale",
    focus: "publicly positions itself around ecommerce marketing measurement, multi-touch attribution, a first-party pixel, benchmarks, and broader measurement such as MMM and incrementality",
    strideContrast: "Stride is intentionally narrower: it centers the operating relationship between Shopify commerce truth, provider-native paid-media evidence, Product × Ads, creative and campaign investigation, inventory pressure, and reviewable recommendations.",
    chooseThemWhen: "You want a broad established measurement suite where attribution methodology, first-party pixel attribution, benchmarks, MMM, and incrementality are central buying criteria.",
    chooseStrideWhen: "You want a focused Shopify decision layer that keeps product, campaign, creative, inventory, and provider evidence connected and exposes the evidence behind recommendations.",
    evidenceNote: "Triple Whale's public attribution pages currently describe multiple attribution models, first-party pixel measurement, ad benchmarks, MMM and incrementality capabilities.",
  },
  {
    slug: "polar-analytics",
    name: "Polar Analytics",
    focus: "publicly positions itself as a broad ecommerce data platform with hundreds of connectors, a governed data foundation, warehouse and semantic-layer capabilities, first-party measurement, and AI agents/MCP access",
    strideContrast: "Stride is not trying to become a general enterprise ecommerce data platform. It focuses on a smaller merchant workflow: understand the Shopify business, connect paid-media entities to products and creatives, surface operational conflicts, and decide what deserves review next.",
    chooseThemWhen: "You need a wide connector catalog, governed cross-company data foundation, warehouse-oriented analytics, or an AI layer across many operational systems.",
    chooseStrideWhen: "Your main problem is Shopify × paid-media decision clarity and you prefer a purpose-built product/ads/inventory workflow over a broad analytics platform.",
    evidenceNote: "Polar's current public site advertises 300+ connectors, a data warehouse and semantic layer, first-party pixel capabilities, and AI/MCP products.",
  },
  {
    slug: "northbeam",
    name: "Northbeam",
    focus: "publicly positions itself as a marketing intelligence and measurement platform centered on multi-touch attribution, incrementality, and media mix modeling, with operational campaign, product, order, and creative analytics",
    strideContrast: "Stride approaches the problem from a Shopify operating layer rather than leading with independent attribution science. It keeps provider attribution labeled, combines it with Shopify facts, and emphasizes product-to-ad relationships, inventory context, and deterministic recommendations.",
    chooseThemWhen: "Independent attribution, incrementality testing, media mix modeling, and sophisticated marketing measurement are the primary problem you are buying to solve.",
    chooseStrideWhen: "You want a lighter Shopify-centered decision workflow that connects commerce, provider evidence, products, creatives, and inventory without requiring a measurement platform to be the center of the stack.",
    evidenceNote: "Northbeam's current public site describes multi-touch attribution, incrementality and MMM as the core marketing-measurement suite, and its documentation exposes product and creative analytics within attribution workflows.",
  },
  {
    slug: "lifetimely",
    name: "Lifetimely",
    focus: "publicly positions itself around profit and loss, lifetime value, customer cohorts, CAC, marketing and product analytics, and customer-behavior reporting for ecommerce brands",
    strideContrast: "Stride goes deeper into paid-media entity structure and Product × Ads: advertising accounts, campaigns, groups, ads, creatives, product mappings, inventory pressure, and recommendation workflows are first-class parts of the product.",
    chooseThemWhen: "Profit reporting, LTV, cohort analysis, CAC, and customer-behavior analytics are the dominant questions you need the product to answer.",
    chooseStrideWhen: "Your dominant question is how Shopify products and inventory interact with campaign, ad, creative, and multi-provider paid-media evidence.",
    evidenceNote: "Lifetimely's current Shopify listing emphasizes profit/P&L, LTV, customer cohorts, CAC, marketing and product analytics, with customer and retention reporting.",
  },
];

function relatedFor(competitor: Competitor) {
  return [
    { href: "/product/ad-intelligence", label: "Stride advertising intelligence", description: "See the Shopify + paid-media operating model behind the comparison." },
    { href: "/product/product-ad-intelligence", label: "Product × Ads", description: "Inspect the product-level advertising workflow that differentiates Stride." },
    { href: `/alternatives/${competitor.slug}`, label: `${competitor.name} alternatives`, description: `A search-oriented guide for teams evaluating alternatives to ${competitor.name}.` },
  ];
}

function comparePage(competitor: Competitor): CommercialPage {
  return {
    path: `compare/stride-vs-${competitor.slug}`,
    eyebrow: "Comparison",
    title: `Stride vs ${competitor.name}`,
    description: `Compare Stride with ${competitor.name}: product focus, Shopify commerce context, paid-media intelligence, attribution approach, product-level decisions, and ideal use cases.`,
    h1: `Stride vs ${competitor.name}: different centers of gravity.`,
    lead: `${competitor.name} ${competitor.focus}. ${competitor.strideContrast} This page is a product-fit comparison, not a claim that one platform is universally better.`,
    keywords: [`Stride vs ${competitor.name}`, `${competitor.name} comparison`, `${competitor.name} alternative`, "Shopify analytics comparison"],
    highlights: ["What problem is each product centered on?", "How does each treat advertising and commerce data?", "Where does Product × Ads fit?", "Which buying criteria should you verify in a demo?"],
    sections: [
      { heading: "The main difference is what each product treats as the center of the decision.", paragraphs: [competitor.evidenceNote, competitor.strideContrast, "The practical implication is that feature checklists can look more similar than the daily workflow feels. Evaluate the question your team needs to answer repeatedly, not just the number of dashboards or integrations on a pricing page."], bullets: [competitor.chooseStrideWhen, competitor.chooseThemWhen] },
      { heading: `When ${competitor.name} may fit the requirement better.`, paragraphs: [competitor.chooseThemWhen, "Validate current plan limits, supported integrations, attribution methodology, data-retention rules, implementation effort, and pricing directly with the vendor because those details can change faster than a comparison page." ] },
      { heading: "When Stride may fit the requirement better.", paragraphs: [competitor.chooseStrideWhen, "Stride is designed for merchants who want the evidence path from Shopify outcome → product → advertising entity → creative or inventory context to remain easy to inspect, with missing evidence represented as unavailable rather than coerced into certainty." ] },
      { heading: "Questions to ask both vendors before choosing.", paragraphs: ["Ask both products the same operational questions and use your own store during the evaluation. That exposes workflow differences more clearly than screenshots."], bullets: ["Can I trace an account-level change to the exact campaign, ad, creative, and product?", "How are missing product mappings and missing advertising evidence represented?", "Which attribution source is shown for each conversion metric?", "How is multi-account and multi-provider scope enforced?", "Can inventory or product economics modify a paid-media recommendation?", "What actions can the tool take, and which require explicit approval?"] },
    ],
    faqs: [
      { question: `Is Stride a replacement for ${competitor.name}?`, answer: `It can overlap with part of the workflow, but the products have different centers of gravity. ${competitor.name} ${competitor.focus}; Stride is centered on Shopify commerce + paid-media product, campaign, creative, and inventory decisions.` },
      { question: `Which is better for Shopify product-level ad decisions?`, answer: "Evaluate how each platform maps advertising entities to products, handles missing mappings, incorporates store-side economics and inventory, and lets you inspect the evidence. Stride makes Product × Ads a first-class workflow." },
      { question: "Are the competitor details on this page permanent?", answer: "No. SaaS products change. This comparison is based on public product positioning reviewed on September 30, 2026; verify current vendor documentation and your required plan before purchasing." },
    ],
    related: relatedFor(competitor),
    updated: "2026-09-30",
  };
}

function alternativePage(competitor: Competitor): CommercialPage {
  return {
    path: `alternatives/${competitor.slug}`,
    eyebrow: "Alternatives",
    title: `${competitor.name} Alternative for Shopify Paid-Media Decisions`,
    description: `Evaluating a ${competitor.name} alternative? See when Stride's Shopify × paid-media, Product × Ads, creative, campaign, and inventory workflow may fit a narrower requirement.`,
    h1: `Looking for a ${competitor.name} alternative? Start with the job you need the tool to do.`,
    lead: `${competitor.name} ${competitor.focus}. If your buying requirement is narrower—Shopify commerce truth connected directly to advertising accounts, campaigns, ads, creatives, products, inventory context, and reviewable recommendations—Stride is built around that workflow.`,
    keywords: [`${competitor.name} alternative`, `${competitor.name} alternatives`, "Shopify analytics alternative", "ecommerce ad analytics"],
    highlights: ["Why are you replacing the current workflow?", "Do you need attribution science or operating intelligence?", "Is product-level ad analysis a core requirement?", "How much platform breadth do you actually need?"],
    sections: [
      { heading: "Do not choose an alternative by copying the old feature checklist.", paragraphs: ["A replacement search usually begins because the current product is too broad, too narrow, too expensive, too difficult to operationalize, or centered on the wrong decision. Write down the recurring question your team cannot answer efficiently before comparing feature rows.", competitor.strideContrast], bullets: ["Define the decision workflow first.", "Separate must-have data sources from nice-to-have connectors.", "Test with real campaign and product edge cases.", "Verify missing-data behavior, not only happy-path screenshots."] },
      { heading: "Where Stride is deliberately focused.", paragraphs: [competitor.chooseStrideWhen, "Stride is designed to keep Shopify commerce facts, provider-native advertising evidence, first-party observations, product mappings, and inventory context distinguishable while still making them navigable together." ] },
      { heading: `Where ${competitor.name}'s broader focus may still matter.`, paragraphs: [competitor.chooseThemWhen, "If those capabilities are central, replacing a broader platform with a narrower tool can create more work rather than less. Test your actual requirement before switching." ] },
      { heading: "Run a practical replacement test.", paragraphs: ["Connect a representative store and ad account, pick a recent performance change, and ask the candidate tool to explain it from account level down to product and creative context. Then repeat with a missing-data case, a low-stock product, and a cross-provider case. The workflow that stays understandable under those conditions is more informative than a polished demo." ] },
    ],
    faqs: [
      { question: `Why consider an alternative to ${competitor.name}?`, answer: "Teams commonly evaluate alternatives when their required workflow, platform breadth, implementation model, or cost no longer matches the product they use. The important step is to define that mismatch before comparing replacements." },
      { question: `Is Stride the same type of product as ${competitor.name}?`, answer: `There is overlap, but not complete equivalence. ${competitor.name} ${competitor.focus}; Stride focuses on Shopify commerce + paid-media decision intelligence at product, campaign, creative, and inventory level.` },
      { question: "How current is this alternative page?", answer: "It was reviewed against public product positioning on September 30, 2026. Verify current vendor features, pricing, limits, and integrations directly before making a purchasing decision." },
    ],
    related: [
      { href: `/compare/stride-vs-${competitor.slug}`, label: `Stride vs ${competitor.name}`, description: "Read the direct product-fit comparison and evaluation questions." },
      { href: "/product/product-ad-intelligence", label: "Product × Ads", description: "See the focused product-level paid-media workflow in Stride." },
      { href: "/pricing", label: "Stride pricing", description: "See the current launch-plan structure shown by Stride." },
    ],
    updated: "2026-09-30",
  };
}

export const comparisonPages: CommercialPage[] = competitors.flatMap((competitor) => [comparePage(competitor), alternativePage(competitor)]);
