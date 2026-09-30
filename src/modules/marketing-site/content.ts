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
  { slug: "ad-intelligence", eyebrow: "Paid media intelligence", title: "Understand paid growth without losing Shopify business truth.", description: "Stride combines Shopify commerce truth with provider-reported Meta, TikTok, and Google Ads evidence for clearer paid-growth decisions.", summary: "See advertising performance beside the commerce outcomes and constraints that actually matter to the store.", points: [
    { title: "Keep sources explicit", body: "Provider-attributed conversions and ROAS stay provider-attributed. Shopify remains the commerce source of truth." },
    { title: "Scope the evidence", body: "Inspect provider, account, currency, and date context without silently combining incompatible facts." },
    { title: "Move from dashboards to decisions", body: "Stride organizes the evidence around products, campaigns, creatives, inventory pressure, and next actions." },
  ]},
  { slug: "campaign-intelligence", eyebrow: "Campaign intelligence", title: "See which campaigns deserve attention next.", description: "Campaign intelligence for Shopify brands across supported paid-media providers, with account and currency scope kept explicit.", summary: "Compare campaign evidence in the same operating context as Shopify performance instead of treating ad-platform metrics as the whole business.", points: [
    { title: "Provider-neutral hierarchy", body: "Navigate campaigns and their normalized lower-level entities across supported providers without pretending every platform exposes identical capabilities." },
    { title: "Comparable context", body: "Review spend, delivery, attributed outcomes, and supported efficiency metrics while preserving provider boundaries." },
    { title: "Actionable findings", body: "Use deterministic thresholds and commerce context to identify campaigns that warrant investigation." },
  ]},
  { slug: "creative-intelligence", eyebrow: "Creative intelligence", title: "Find the creatives earning another look.", description: "Creative intelligence for Shopify brands using supported Meta, TikTok, and Google Ads creative evidence alongside commerce context.", summary: "Stride helps separate creative performance questions from campaign structure so merchants can investigate what customers are actually responding to.", points: [
    { title: "Creative-level evidence", body: "Inspect the creative or asset evidence a provider actually exposes, without fabricating unsupported equivalence." },
    { title: "Spot fatigue and concentration", body: "Use historical delivery and outcome patterns to find creatives that may be weakening or carrying disproportionate performance." },
    { title: "Connect to products", body: "Where defensible mappings exist, move from a creative to the Shopify products and commercial context connected to it." },
  ]},
  { slug: "product-ad-intelligence", eyebrow: "Product × Ads", title: "See which products deserve your ad budget.", description: "Product-level advertising intelligence that connects Shopify products with defensibly mapped paid-media evidence.", summary: "Stride brings product economics, inventory, and mapped advertising evidence into one decision surface so spend can be judged against the product it is trying to sell.", points: [
    { title: "Product-level paid evidence", body: "Mapped spend remains exact where the underlying relationship is defensible; shared or ambiguous spend stays separate." },
    { title: "Commerce context first", body: "Revenue, orders, contribution, inventory, and product state remain grounded in Shopify data rather than provider estimates." },
    { title: "Find waste and opportunity", body: "Investigate products receiving spend without enough commercial support and products with stronger economics that may deserve testing." },
  ]},
  { slug: "inventory-ad-intelligence", eyebrow: "Inventory-aware advertising", title: "Stop treating ad spend and inventory as separate decisions.", description: "Inventory-aware advertising intelligence for Shopify brands: connect stock pressure and product demand with paid-media evidence.", summary: "A campaign can look healthy inside an ad platform while the product it sells is nearly unavailable. Stride puts those constraints into the same decision context.", points: [
    { title: "Low-stock pressure", body: "Surface products where advertising pressure and inventory availability are moving in opposite directions." },
    { title: "Unknown stays unknown", body: "Missing velocity or inventory evidence is not silently converted into zero demand or zero risk." },
    { title: "Protect efficient spend", body: "Use inventory context to decide when to investigate, reduce, redirect, or preserve spend rather than reacting to ROAS alone." },
  ]},
];

export const integrationPages: MarketingPage[] = [
  { slug: "shopify", eyebrow: "Shopify integration", title: "Shopify is the commerce truth inside Stride.", description: "Connect Shopify commerce, product, inventory, order, and storefront evidence to Stride's advertising intelligence workspace.", summary: "Stride uses Shopify as the business-side source for store performance while keeping paid-media attribution separate.", points: [
    { title: "Products and orders", body: "Bring product and order facts into analysis so paid performance can be evaluated against what the store actually sold." },
    { title: "Inventory context", body: "Use available stock and product context to detect where paid growth decisions can create operational pressure." },
    { title: "First-party behavior", body: "When Stride Pixel is enabled, observed storefront sessions and funnel behavior add another first-party evidence layer." },
  ]},
  { slug: "meta-ads", eyebrow: "Meta Ads integration", title: "Connect Meta Ads evidence to Shopify outcomes.", description: "Stride connects supported Meta Ads account, campaign, ad set, ad, creative, and metric evidence with Shopify commerce context.", summary: "Keep Meta-reported advertising outcomes visible without relabeling them as Shopify truth.", points: [
    { title: "Account-scoped reads", body: "Selected advertising-account scope follows the merchant's authorized connection and stays attached to the resulting evidence." },
    { title: "Campaign to creative", body: "Inspect normalized campaign, group, ad, creative, and daily metric evidence where Meta exposes it." },
    { title: "Product mappings", body: "Use defensible product mappings to connect paid-media entities with Shopify products without allocating ambiguous spend." },
  ]},
  { slug: "tiktok-ads", eyebrow: "TikTok Ads integration", title: "Bring TikTok Ads into the same paid-growth workspace.", description: "Stride normalizes supported TikTok Ads evidence into the same provider-neutral operating model used for paid-media analysis.", summary: "Compare TikTok within a consistent workspace while keeping TikTok-specific attribution and capability boundaries explicit.", points: [
    { title: "Provider-neutral structure", body: "Campaigns, ad groups, ads, creatives, and daily metrics fit a shared model where the provider exposes equivalent evidence." },
    { title: "No fake parity", body: "Capabilities that TikTok does not expose in the same way remain unavailable instead of being invented for visual consistency." },
    { title: "Shopify context", body: "Judge TikTok performance beside product, order, inventory, and first-party storefront evidence from the store." },
  ]},
  { slug: "google-ads", eyebrow: "Google Ads integration", title: "Analyze Google Ads beside Shopify commerce truth.", description: "Stride brings supported Google Ads campaign and performance evidence into a provider-neutral Shopify intelligence workspace.", summary: "Search, Shopping, and Performance Max structures do not always map cleanly to social advertising. Stride preserves those differences while normalizing what is safely comparable.", points: [
    { title: "Normalized paid-media evidence", body: "Use a shared account, campaign, group, ad or asset model where Google exposes compatible entities." },
    { title: "Product mapping limits", body: "Shopping or Performance Max spend without defensible product-level mappings remains unmapped rather than being spread across products." },
    { title: "Same-currency analysis", body: "Stride avoids silently combining incompatible currency facts across accounts or providers." },
  ]},
];

export const useCasePages: MarketingPage[] = [
  { slug: "reduce-wasted-ad-spend", eyebrow: "Use case", title: "Find ad spend that deserves investigation.", description: "Use Shopify commerce truth, paid-media evidence, and product context to identify spend that may not be earning its place.", summary: "Stride does not promise that every flagged dollar is waste. It gives merchants the evidence needed to investigate weak economics, poor mapping, low stock, or underperforming paid activity.", points: [
    { title: "Start with economics", body: "Look beyond platform ROAS to the Shopify-side product and commercial facts available for the same period." },
    { title: "Keep attribution honest", body: "Provider-reported conversions remain provider evidence, not guaranteed incremental Shopify revenue." },
    { title: "Prioritize the queue", body: "Use deterministic findings to focus attention on the products and paid entities with the clearest mismatch." },
  ]},
  { slug: "find-winning-products", eyebrow: "Use case", title: "Find products with stronger commercial signals.", description: "Compare Shopify product performance with mapped paid-media evidence to find products worth deeper investment analysis.", summary: "A winning product is more than high revenue. Stride helps merchants inspect product economics, demand, inventory, and paid support together.", points: [
    { title: "Product truth", body: "Start with Shopify product performance and availability." },
    { title: "Paid support", body: "See whether defensibly mapped paid activity is helping, hurting, or missing from the product's growth story." },
    { title: "Operational readiness", body: "Check inventory pressure before deciding that a strong product should receive more traffic." },
  ]},
  { slug: "find-winning-creatives", eyebrow: "Use case", title: "Find creatives worth another test.", description: "Use provider creative evidence and Shopify context to identify creatives that warrant more investigation or iteration.", summary: "Stride helps merchants inspect creative performance without pretending creative metrics alone prove profitability.", points: [
    { title: "Creative signal", body: "Review the impressions, clicks, spend, attributed outcomes, and supported efficiency metrics a provider actually reports." },
    { title: "Historical pattern", body: "Look for sustained performance, concentration, and deterioration instead of reacting to a single daily spike." },
    { title: "Commercial context", body: "Where mappings support it, connect creative performance back to the Shopify products being promoted." },
  ]},
  { slug: "inventory-aware-ad-spend", eyebrow: "Use case", title: "Make ad-spend decisions with inventory in view.", description: "Connect Shopify inventory pressure to paid-media activity so low stock and advertising demand are not managed in separate tools.", summary: "Inventory should constrain paid-growth decisions when the evidence supports it. Stride surfaces that relationship without turning unknown sales velocity into factual zero demand.", points: [
    { title: "Low-stock products", body: "Identify products under paid pressure while availability is becoming constrained." },
    { title: "Overstock questions", body: "Investigate products with inventory depth and weak demand evidence without assuming missing velocity equals no demand." },
    { title: "Redirect attention", body: "Use the combined evidence to decide which products deserve a budget, merchandising, or inventory review." },
  ]},
  { slug: "shopify-product-profitability", eyebrow: "Use case", title: "Judge product performance after advertising context.", description: "Combine Shopify product economics with compatible mapped paid spend to understand contribution after ads where the required evidence exists.", summary: "Stride keeps unavailable contribution-after-ads unavailable when compatible advertising evidence is missing rather than forcing a misleading number.", points: [
    { title: "Commerce economics", body: "Use available revenue, cost, and contribution evidence from the store." },
    { title: "Compatible mapped spend", body: "Apply paid spend only when currency and mapping evidence are compatible with the product-level calculation." },
    { title: "Missing evidence stays visible", body: "When cost, mapping, or currency requirements are not met, Stride shows the limitation instead of manufacturing profitability." },
  ]},
  { slug: "multi-channel-ad-analytics", eyebrow: "Use case", title: "Analyze Meta, TikTok, and Google Ads without flattening their differences.", description: "Provider-neutral paid-media analytics for Shopify brands with provider, account, currency, and attribution boundaries preserved.", summary: "Stride creates one operating model for the evidence that can be normalized safely and keeps provider-specific limitations explicit.", points: [
    { title: "One hierarchy", body: "Navigate normalized campaign and lower-level paid-media entities across supported providers." },
    { title: "One scope model", body: "Carry provider, account, date, and currency context through overview and drill-down views." },
    { title: "No silent blending", body: "Do not combine incompatible currencies or present provider-attributed outcomes as a single Shopify revenue truth." },
  ]},
  { slug: "shopify-ad-reporting", eyebrow: "Use case", title: "Build a paid-growth view around the store, not just the ad account.", description: "Shopify advertising reporting that connects paid-media evidence with products, orders, inventory, and first-party storefront behavior.", summary: "Reporting becomes more useful when the merchant can move from a paid-media result into the Shopify context needed to interpret it.", points: [
    { title: "Commerce plus ads", body: "Put Shopify operating truth and provider evidence side by side while preserving source labels." },
    { title: "Drill into entities", body: "Move from overview trends to campaigns, groups, ads, creatives, products, and mappings." },
    { title: "Decision trail", body: "Keep findings, limitations, and evidence understandable enough for a merchant to verify before acting." },
  ]},
  { slug: "first-party-storefront-intelligence", eyebrow: "Use case", title: "See the storefront journey behind paid growth.", description: "Use Stride Pixel first-party behavior evidence to inspect Shopify sessions, funnels, product behavior, and linked purchases.", summary: "Paid platforms explain their own delivery. First-party storefront evidence helps explain what visitors actually did after they arrived.", points: [
    { title: "Observed sessions", body: "Use first-party session evidence rather than estimated funnel steps." },
    { title: "Journey stages", body: "Inspect product views, add-to-cart, checkout, and linked purchase behavior where observed." },
    { title: "Separate attribution layers", body: "Keep first-party observed behavior distinct from provider-reported attribution so one source is not silently substituted for another." },
  ]},
];

export const comparisonPages: MarketingPage[] = [
  ["stride-vs-triple-whale", "Triple Whale"], ["stride-vs-polar-analytics", "Polar Analytics"], ["stride-vs-northbeam", "Northbeam"], ["stride-vs-lifetimely", "Lifetimely"], ["stride-vs-trueprofit", "TrueProfit"], ["stride-vs-lebesgue", "Lebesgue"],
].map(([slug, competitor]) => ({
  slug,
  eyebrow: "Comparison",
  title: `Stride vs ${competitor}: choose the model that matches your decision workflow.`,
  description: `Compare Stride with ${competitor} for Shopify commerce, paid-media, product, creative, inventory, and decision intelligence workflows.`,
  summary: `This page focuses on Stride's product model rather than claiming unsupported details about ${competitor}. Verify the competitor's current pricing and capabilities on its official site before purchasing.`,
  points: [
    { title: "Stride's core model", body: "Shopify remains commerce truth while Meta, TikTok, and Google Ads remain provider-attributed paid-media evidence." },
    { title: "Product × Ads", body: "Stride emphasizes defensible product-to-ad mappings, compatible paid-spend analysis, and explicit unmapped or ambiguous spend." },
    { title: "Inventory-aware decisions", body: "Stride places inventory constraints beside paid-media evidence instead of treating stock and advertising as unrelated workstreams." },
  ],
}));

export const alternativePages: MarketingPage[] = ["triple-whale", "polar-analytics", "northbeam", "lifetimely"].map((slug) => {
  const competitor = slug.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
  return {
    slug,
    eyebrow: "Alternative",
    title: `Looking for a ${competitor} alternative? Evaluate the decision model, not just the dashboard count.`,
    description: `Consider Stride as a ${competitor} alternative for Shopify product × ads, inventory-aware paid growth, creative intelligence, and provider-neutral analysis.`,
    summary: "The right analytics product depends on your stack and decision workflow. Stride is built around explicit evidence boundaries and merchant-verifiable recommendations.",
    points: [
      { title: "Shopify-first business truth", body: "Stride keeps Shopify commerce facts separate from provider-reported attribution." },
      { title: "Product and inventory context", body: "Paid-media decisions can be investigated alongside the products and inventory they affect." },
      { title: "Explainable recommendations", body: "Merchant-facing findings focus on concrete values, thresholds, limitations, and next actions rather than opaque confidence scores." },
    ],
  } satisfies MarketingPage;
});

export const allCommercialPages = [
  ...productPages.map((page) => ({ ...page, path: `/product/${page.slug}` })),
  ...integrationPages.map((page) => ({ ...page, path: `/integrations/${page.slug}` })),
  ...useCasePages.map((page) => ({ ...page, path: `/use-cases/${page.slug}` })),
  ...comparisonPages.map((page) => ({ ...page, path: `/compare/${page.slug}` })),
  ...alternativePages.map((page) => ({ ...page, path: `/alternatives/${page.slug}` })),
];

export function findPage(collection: MarketingPage[], slug: string) {
  return collection.find((page) => page.slug === slug);
}
