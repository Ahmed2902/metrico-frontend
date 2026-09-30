export type KnowledgePage = {
  slug: string;
  title: string;
  description: string;
  answer: string;
  sections: { heading: string; body: string }[];
  related?: string[];
};

export const guidePages: KnowledgePage[] = [
  {
    slug: "shopify-ad-analytics",
    title: "Shopify Ad Analytics: What to Measure Beyond Platform ROAS",
    description: "A practical guide to Shopify advertising analytics across store truth, provider attribution, products, creatives, inventory, and profitability.",
    answer: "Shopify ad analytics should combine store-side commerce facts with provider-reported advertising evidence without pretending those sources are interchangeable. The goal is to understand what happened, where the evidence came from, and which paid-growth decision deserves review next.",
    sections: [
      { heading: "Start with Shopify business truth", body: "Use orders, revenue, product performance, inventory, and available margin evidence from Shopify as the store-side operating truth. These are different from conversions attributed by an ad platform." },
      { heading: "Keep provider attribution separate", body: "Meta, TikTok, and Google Ads can each report attributed outcomes under their own measurement rules. Those outcomes are useful, but should remain labelled by provider and account." },
      { heading: "Add product and inventory context", body: "A campaign can look efficient while driving demand into low-stock products or weak-margin products. Product and inventory context changes the decision even when ad-platform metrics look healthy." },
    ],
  },
  {
    slug: "roas-vs-mer",
    title: "ROAS vs MER for Shopify Brands",
    description: "Understand the difference between provider ROAS and blended marketing efficiency ratio, including when each metric is useful and where each can mislead.",
    answer: "ROAS usually compares attributed revenue with ad spend inside a specific advertising context. MER compares broader business revenue with total marketing spend. ROAS is useful for provider-level investigation; MER is better for a blended business view, but only when the revenue and spend scope are compatible.",
    sections: [
      { heading: "ROAS is attribution-dependent", body: "A provider ROAS inherits that provider's attribution logic, window, event model, and account scope. Treat it as provider-reported evidence rather than universal Shopify revenue truth." },
      { heading: "MER is broader", body: "MER is typically calculated as total revenue divided by total marketing spend for a compatible period. It can reduce dependence on one provider's attribution model but still requires careful currency and scope handling." },
      { heading: "Use both for different questions", body: "Use ROAS to investigate how a provider or campaign reports performance. Use MER to judge broader paid-growth efficiency when spend and business revenue are measured on compatible terms." },
    ],
  },
  {
    slug: "product-level-ad-performance",
    title: "How to Measure Product-Level Ad Performance on Shopify",
    description: "A guide to connecting Shopify products with paid-media spend without allocating ambiguous or shared advertising costs as if they were exact.",
    answer: "Product-level ad performance is most reliable when a paid-media entity can be defensibly mapped to a Shopify product. Exact mapped spend should stay separate from shared, ambiguous, or unmapped spend so product profitability is not manufactured from weak assumptions.",
    sections: [
      { heading: "Map before you calculate", body: "A product-level calculation needs a defensible relationship between the ad entity and the Shopify product. URLs, catalog identifiers, product references, and explicit mappings can provide stronger evidence than naming similarity alone." },
      { heading: "Do not spread ambiguous spend", body: "If one campaign promotes many products or the destination does not identify a product, allocating spend evenly can create false precision. Keep shared or unmapped spend visible as a limitation." },
      { heading: "Combine with commerce economics", body: "After mapping, evaluate product revenue, contribution, inventory, and other store-side facts alongside compatible paid spend rather than using attributed conversion value alone." },
    ],
  },
  {
    slug: "inventory-aware-advertising",
    title: "Inventory-Aware Advertising for Shopify",
    description: "How to use inventory availability, demand evidence, and ad spend together so campaigns do not create avoidable stock pressure.",
    answer: "Inventory-aware advertising means treating stock availability as a constraint on paid growth. Before scaling a product, inspect whether inventory can support additional demand; before cutting spend, distinguish genuine weak demand from missing or incomplete sales-velocity evidence.",
    sections: [
      { heading: "Low stock changes the scaling decision", body: "A profitable ad can still be a bad short-term decision if the promoted product is about to become unavailable and there is no replenishment plan." },
      { heading: "Overstock is not the same as zero demand", body: "Unknown sales velocity should remain unknown. Missing history should not be converted into factual zero demand simply to produce an overstock recommendation." },
      { heading: "Use inventory as decision context", body: "The goal is not to let inventory automatically control campaigns. It is to make stock pressure visible before merchants redirect, preserve, reduce, or increase spend." },
    ],
  },
  {
    slug: "meta-ads-shopify",
    title: "Meta Ads + Shopify Analytics: A Practical Measurement Model",
    description: "How to analyze Meta Ads with Shopify while keeping provider attribution, store truth, product mappings, and currency scope explicit.",
    answer: "A reliable Meta Ads and Shopify setup keeps Meta's attributed outcomes separate from Shopify commerce facts, then joins the two only for questions where account, date, currency, and product mapping evidence are compatible.",
    sections: [
      { heading: "Meta explains Meta delivery", body: "Campaign, ad set, ad, creative, spend, and attributed outcome metrics are useful for understanding how Meta reports performance." },
      { heading: "Shopify explains the store", body: "Orders, revenue, products, inventory, and first-party storefront behavior provide the store-side evidence needed to interpret paid results." },
      { heading: "Join carefully", body: "Product-level analysis requires defensible mappings. Blended analysis requires compatible currency and time scope. Missing evidence should stop a calculation rather than silently becoming zero." },
    ],
  },
  {
    slug: "google-ads-shopify",
    title: "Google Ads + Shopify Analytics",
    description: "How to interpret Google Ads alongside Shopify commerce evidence without forcing Shopping, Search, and Performance Max into false parity.",
    answer: "Google Ads should be analyzed beside Shopify commerce truth while preserving the structural differences between Search, Shopping, Performance Max, and other campaign types. Normalize only the evidence that is truly comparable.",
    sections: [
      { heading: "Campaign structures differ", body: "Google campaign and asset structures can differ materially from social ad platforms. A shared analytics layer should preserve provider-specific limitations rather than invent matching entities." },
      { heading: "Shopping mappings need evidence", body: "Product-level spend should only be assigned when the underlying campaign or feed evidence supports a defensible product relationship." },
      { heading: "Keep attribution labelled", body: "Google-reported conversion value remains Google-attributed evidence. Shopify order and revenue data remain store-side commerce truth." },
    ],
  },
  {
    slug: "tiktok-ads-shopify",
    title: "TikTok Ads + Shopify Analytics",
    description: "A provider-aware model for combining TikTok Ads evidence with Shopify products, orders, inventory, and first-party storefront behavior.",
    answer: "TikTok Ads and Shopify analytics work best when TikTok's campaign and attribution evidence remains source-labelled, while Shopify provides the independent commerce context needed to judge what the advertising means for the business.",
    sections: [
      { heading: "Keep provider context", body: "TikTok metrics should retain their provider and account context, especially when compared with Meta or Google Ads." },
      { heading: "Inspect creative evidence", body: "Creative-level delivery and attributed outcomes can help identify assets worth deeper investigation, but they do not alone prove product profitability." },
      { heading: "Connect to Shopify cautiously", body: "Use defensible product mappings and compatible date or currency scope before calculating product-level outcomes that depend on both systems." },
    ],
  },
  {
    slug: "creative-performance-metrics",
    title: "Creative Performance Metrics That Actually Help Shopify Decisions",
    description: "How to use impressions, clicks, spend, CTR, CPA, attributed outcomes, fatigue, and product context without reducing creative analysis to one metric.",
    answer: "Creative performance should be evaluated as a pattern across delivery, engagement, cost, attributed outcomes, and commercial context. No single metric proves that a creative is a winner.",
    sections: [
      { heading: "Delivery tells you exposure", body: "Impressions and spend show how much opportunity the creative had to perform. Very low delivery can make downstream comparisons unstable." },
      { heading: "Engagement is not profitability", body: "CTR and click volume can indicate response, but high engagement can still lead to weak product economics or low-quality traffic." },
      { heading: "Look for sustained patterns", body: "Investigate consistent strength, deterioration, or concentration over time rather than reacting to one unusually good or bad day." },
    ],
  },
  {
    slug: "ad-fatigue",
    title: "What Is Ad Fatigue and How Should Shopify Brands Detect It?",
    description: "A practical explanation of ad fatigue using historical delivery and outcome patterns instead of a single arbitrary threshold.",
    answer: "Ad fatigue is a deterioration pattern in which repeated exposure no longer produces the same response or outcome quality. Detect it through historical changes in delivery, engagement, cost, and attributed outcomes while controlling for major campaign or audience changes.",
    sections: [
      { heading: "Fatigue is a pattern", body: "A rising frequency or falling CTR can be a clue, but neither metric alone proves fatigue. Look for multiple signals moving together over time." },
      { heading: "Context matters", body: "Budget changes, audience changes, seasonality, offer changes, and inventory availability can all create performance shifts that look like creative fatigue." },
      { heading: "Use findings to investigate", body: "A useful system should flag evidence that warrants a creative review, not claim certainty from one weak signal." },
    ],
  },
  {
    slug: "shopify-product-profitability",
    title: "Shopify Product Profitability After Advertising",
    description: "How to reason about product contribution after ads when costs, mappings, currencies, and paid-media evidence are incomplete.",
    answer: "Product profitability after advertising is only trustworthy when product economics and compatible product-level paid spend are available. If required cost, mapping, or currency evidence is missing, the calculation should remain unavailable instead of defaulting missing values to zero.",
    sections: [
      { heading: "Start with product economics", body: "Revenue alone is not profit. Product-level analysis should use the best available cost and contribution evidence from the commerce side." },
      { heading: "Add only compatible paid spend", body: "Spend must belong to the relevant product and compatible currency or scope before it can be subtracted from product contribution." },
      { heading: "Unavailable is better than wrong", body: "A missing cost or mapping is an information problem. Turning it into zero creates false precision and can reverse the merchant's decision." },
    ],
  },
  {
    slug: "shopify-ad-reporting",
    title: "How to Build a Shopify Ad Reporting System",
    description: "A reporting architecture for Shopify brands that keeps commerce truth, provider attribution, first-party behavior, products, and inventory connected but distinct.",
    answer: "A strong Shopify ad reporting system separates data by source, applies consistent account and date scope, preserves missing evidence, and lets merchants drill from business outcomes into campaigns, creatives, products, mappings, and storefront behavior.",
    sections: [
      { heading: "Design around source boundaries", body: "Shopify, first-party storefront events, and paid-media providers answer different questions. The reporting model should make those boundaries obvious." },
      { heading: "Preserve drill-down context", body: "When a merchant moves from an overview into a campaign or product, provider, account, date, and currency scope should travel with the investigation." },
      { heading: "Make limitations visible", body: "Missing mappings, incomplete history, incompatible currencies, and unsupported provider capabilities should appear as limitations rather than disappearing inside a blended total." },
    ],
  },
  {
    slug: "shopify-pixel-attribution",
    title: "Shopify First-Party Pixel Attribution vs Ad-Platform Attribution",
    description: "Understand the difference between first-party observed storefront behavior and conversions attributed by Meta, TikTok, or Google Ads.",
    answer: "First-party storefront evidence records what Stride observes on the merchant's site, while ad platforms apply their own attribution logic to claim outcomes. These are complementary evidence layers, not interchangeable versions of the same number.",
    sections: [
      { heading: "First-party evidence is observational", body: "Sessions, product views, add-to-cart events, checkout events, and linked purchases reflect observed storefront behavior when the tracking implementation captured them." },
      { heading: "Provider attribution is modeled by the provider", body: "Meta, TikTok, and Google Ads each decide which outcomes to attribute based on their own identifiers, windows, event models, and reporting rules." },
      { heading: "Compare without relabelling", body: "Use the difference between the sources as useful evidence, but do not present a provider conversion as if it were a directly observed Shopify purchase unless the underlying evidence supports that claim." },
    ],
  },
  {
    slug: "multi-channel-ad-analytics",
    title: "Multi-Channel Ad Analytics for Shopify Without Bad Blending",
    description: "How to compare Meta, TikTok, and Google Ads while preserving provider, account, currency, and attribution boundaries.",
    answer: "Multi-channel ad analytics should normalize compatible dimensions and metrics while keeping provider-specific attribution, unsupported capabilities, and incompatible currencies separate. One dashboard does not require one blended truth.",
    sections: [
      { heading: "Normalize structure carefully", body: "Shared concepts such as account, campaign, spend, impressions, clicks, and dates can often be normalized. Lower-level structures and creative capabilities may not be identical." },
      { heading: "Do not silently convert currency", body: "Spend from different currencies should not be added together unless an explicit, auditable FX conversion model exists." },
      { heading: "Use Shopify for business-side comparison", body: "Provider metrics explain provider performance. Shopify commerce facts provide the independent business context used to judge the overall store outcome." },
    ],
  },
  {
    slug: "how-to-find-products-wasting-ad-spend",
    title: "How to Find Shopify Products That May Be Wasting Ad Spend",
    description: "A step-by-step framework for identifying product-level paid spend that deserves investigation without assuming every weak signal is waste.",
    answer: "Start with defensibly mapped paid spend, then inspect Shopify product revenue, contribution, demand, inventory, and trend context. Flag products where paid pressure and business evidence disagree, but treat the result as an investigation queue rather than automatic proof of waste.",
    sections: [
      { heading: "Require a defensible mapping", body: "Do not judge product-level waste from campaign spend that cannot be tied to the product with adequate evidence." },
      { heading: "Check the store-side outcome", body: "Inspect revenue, orders, contribution, availability, and first-party behavior rather than relying only on provider conversion value." },
      { heading: "Prioritize mismatches", body: "Examples include high mapped spend with weak product economics, strong paid demand into near-stockout inventory, or spend concentration on products with materially stronger alternatives." },
    ],
  },
  {
    slug: "how-to-allocate-ad-budget-by-product",
    title: "How to Allocate Shopify Ad Budget by Product",
    description: "A decision framework for product-level ad budgets using profitability, demand, inventory, mappings, and paid performance evidence.",
    answer: "Product-level budget allocation should balance commercial strength, defensible paid-media evidence, inventory readiness, and uncertainty. Scale only where the evidence needed for the decision is actually available.",
    sections: [
      { heading: "Rank commercial readiness", body: "Use product performance and available contribution evidence to identify products that can economically support more paid demand." },
      { heading: "Check inventory capacity", body: "A product with strong economics but insufficient stock may need replenishment or spend protection rather than immediate scaling." },
      { heading: "Treat uncertainty as a constraint", body: "Weak mappings, missing costs, incomplete history, or incompatible currencies should reduce confidence in the allocation decision rather than being filled with guessed zeros." },
    ],
  },
];

export const glossaryPages: KnowledgePage[] = [
  ["roas", "ROAS", "Return on ad spend (ROAS) compares attributed revenue or conversion value with advertising spend. Its meaning depends on the attribution source and scope used in the numerator."],
  ["mer", "MER", "Marketing efficiency ratio (MER) compares broader business revenue with marketing spend for a compatible period. It is commonly used as a blended efficiency metric."],
  ["cpa", "CPA", "Cost per acquisition (CPA) divides spend by a defined acquisition event. The event definition and attribution source determine what the metric actually means."],
  ["cpm", "CPM", "Cost per mille (CPM) is the cost for one thousand impressions. It describes delivery cost, not profitability."],
  ["cpc", "CPC", "Cost per click (CPC) divides spend by clicks. A low CPC can still produce poor business outcomes if traffic quality is weak."],
  ["ctr", "CTR", "Click-through rate (CTR) is clicks divided by impressions. It is an engagement signal, not a direct profit metric."],
  ["aov", "AOV", "Average order value (AOV) is order revenue divided by order count for a defined scope and period."],
  ["contribution-margin", "Contribution Margin", "Contribution margin is revenue remaining after the variable costs included by the merchant's calculation. The exact definition depends on which costs are available and intentionally included."],
  ["attribution-window", "Attribution Window", "An attribution window is the period in which an advertising platform may credit an outcome to an earlier ad interaction. Different providers can use different rules."],
  ["view-through-attribution", "View-Through Attribution", "View-through attribution credits some conversions after an ad impression even when the user did not click the ad. It is provider-attributed evidence and should remain source-labelled."],
  ["capi", "Conversions API (CAPI)", "Meta Conversions API is a server-side event transmission method that can complement browser-based event collection. It does not make every reported conversion automatically equal to Shopify revenue."],
  ["pixel", "Marketing Pixel", "A marketing pixel is browser-side tracking used to observe events or support attribution. First-party storefront tracking and provider pixels can collect different evidence for different purposes."],
].map(([slug, title, answer]) => ({
  slug,
  title: `${title}: Definition for Shopify & Paid Media`,
  description: `${title} explained for Shopify merchants and paid-media analysis, with practical context and limitations.`,
  answer,
  sections: [
    { heading: `What ${title} tells you`, body: answer },
    { heading: `What ${title} does not tell you`, body: `${title} should not be treated as a complete business decision by itself. Product economics, source attribution, inventory, date scope, and data availability can materially change the interpretation.` },
    { heading: "How Stride treats the metric", body: "Stride keeps the metric attached to its underlying source and scope, preserves unavailable evidence, and avoids silently combining incompatible provider or currency facts." },
  ],
}));

export function findKnowledgePage(collection: KnowledgePage[], slug: string) {
  return collection.find((page) => page.slug === slug);
}
