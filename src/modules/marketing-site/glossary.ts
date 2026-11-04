export type GlossaryEntry = {
  slug: string;
  term: string;
  abbreviation?: string;
  shortDefinition: string;
  description: string;
  formula?: string;
  example?: string;
  notes: string[];
  relatedTerms: string[];
  relatedGuides: string[];
};

export const glossaryEntries: GlossaryEntry[] = [
  {
    slug: "roas",
    term: "Return on Ad Spend",
    abbreviation: "ROAS",
    shortDefinition: "ROAS compares revenue credited to advertising with the advertising spend used to generate that measured result.",
    description: "ROAS is an advertising-efficiency ratio. Its meaning depends on the revenue source in the numerator: a provider-reported ROAS uses that provider's attribution model, while a store-revenue-to-spend ratio answers a broader business-efficiency question. Always label the source, time window, account, and currency before comparing ROAS values.",
    formula: "ROAS = attributed revenue ÷ ad spend",
    example: "$12,000 of provider-attributed revenue ÷ $4,000 of spend = 3.0 ROAS.",
    notes: ["ROAS is not the same as profit.", "Different providers can attribute the same order differently.", "Margin, refunds, inventory, and repeat value can change the scaling decision."],
    relatedTerms: ["mer", "blended-roas", "attribution-window"],
    relatedGuides: ["roas", "roas-vs-mer"],
  },
  {
    slug: "mer",
    term: "Marketing Efficiency Ratio",
    abbreviation: "MER",
    shortDefinition: "MER is a blended efficiency ratio commonly used to compare store revenue with total included marketing or paid-media spend.",
    description: "Ecommerce teams often use MER as a business-level efficiency view rather than a channel-attribution metric. Definitions vary: one team may divide total Shopify revenue by paid-media spend, while another includes broader marketing costs. The formula should therefore be stated explicitly wherever MER is displayed.",
    formula: "Common ecommerce MER = total store revenue ÷ total included paid-media spend",
    example: "$100,000 of store revenue ÷ $25,000 of included paid-media spend = 4.0 MER.",
    notes: ["MER does not prove that advertising caused all store revenue.", "An incomplete spend denominator can make MER look artificially strong.", "Use lower-level channel and campaign metrics to explain why MER changed."],
    relatedTerms: ["roas", "blended-roas", "aov"],
    relatedGuides: ["mer", "roas-vs-mer"],
  },
  {
    slug: "cpa",
    term: "Cost per Acquisition",
    abbreviation: "CPA",
    shortDefinition: "CPA measures how much advertising spend is associated with each measured acquisition or conversion.",
    description: "CPA divides spend by the number of acquisitions in the selected source and scope. The word acquisition must be defined: it can mean a purchase, lead, new customer, subscription, or another conversion event. Provider CPA and store-derived new-customer acquisition cost are not automatically the same metric.",
    formula: "CPA = ad spend ÷ measured acquisitions",
    example: "$2,000 of spend ÷ 50 attributed purchases = $40 CPA.",
    notes: ["Define the conversion event before comparing CPA.", "A low CPA can still be unattractive when contribution is weak.", "Attribution windows and modeled conversions can change provider CPA."],
    relatedTerms: ["conversion-rate", "cpc", "roas"],
    relatedGuides: ["shopify-ad-analytics", "creative-analytics"],
  },
  {
    slug: "cpm",
    term: "Cost per Mille",
    abbreviation: "CPM",
    shortDefinition: "CPM is the advertising cost per 1,000 impressions.",
    description: "CPM is primarily a delivery-price metric. It shows how expensive it was to buy impression volume in a given campaign, audience, placement, or period. A changing CPM can affect downstream economics, but it does not by itself tell you whether the creative, offer, or product generated valuable customer action.",
    formula: "CPM = (ad spend ÷ impressions) × 1,000",
    example: "$500 of spend ÷ 100,000 impressions × 1,000 = $5 CPM.",
    notes: ["Compare CPM only across reasonably similar objectives and inventory.", "Lower CPM is not automatically better if traffic quality is weaker.", "Use CTR and downstream conversion evidence to interpret delivery cost."],
    relatedTerms: ["ctr", "cpc", "frequency"],
    relatedGuides: ["creative-analytics", "ad-fatigue"],
  },
  {
    slug: "cpc",
    term: "Cost per Click",
    abbreviation: "CPC",
    shortDefinition: "CPC measures advertising spend per measured click.",
    description: "CPC is useful for understanding the cost of generating traffic from an ad. It is influenced by auction price, creative response, targeting, placement, objective, and the provider's click definition. A cheaper click is only valuable if the resulting traffic supports the campaign's downstream goal.",
    formula: "CPC = ad spend ÷ measured clicks",
    example: "$900 of spend ÷ 1,500 clicks = $0.60 CPC.",
    notes: ["Confirm whether the provider reports all clicks, link clicks, or another click definition.", "CPC should be read with conversion rate and product economics.", "A rising CPC can come from CPM, CTR, or both."],
    relatedTerms: ["ctr", "cpm", "conversion-rate"],
    relatedGuides: ["creative-analytics", "shopify-ad-analytics"],
  },
  {
    slug: "ctr",
    term: "Click-Through Rate",
    abbreviation: "CTR",
    shortDefinition: "CTR measures the share of measured impressions that generated the defined click action.",
    description: "CTR is commonly used as an engagement signal for ad creative and delivery. The exact numerator can vary by platform—for example, link clicks versus broader click types—so comparisons should use consistent definitions. High CTR can indicate strong attention or relevance, but it does not guarantee downstream conversion or profitable acquisition.",
    formula: "CTR = measured clicks ÷ impressions × 100%",
    example: "2,000 link clicks ÷ 100,000 impressions = 2% CTR.",
    notes: ["Use a consistent click definition.", "High CTR can coexist with weak conversion rate.", "Trend CTR with frequency and downstream outcomes when reviewing creative deterioration."],
    relatedTerms: ["cpc", "cpm", "frequency"],
    relatedGuides: ["creative-analytics", "ad-fatigue"],
  },
  {
    slug: "aov",
    term: "Average Order Value",
    abbreviation: "AOV",
    shortDefinition: "AOV is the average order revenue across the orders included in a selected period or cohort.",
    description: "AOV is a store-side commerce metric that helps explain how much revenue an average order contributes before costs. It can change because of product mix, pricing, discounts, bundles, upsells, seasonality, or customer mix. AOV should use a clearly defined revenue basis, especially when refunds, taxes, or shipping are included differently across reports.",
    formula: "AOV = included order revenue ÷ included order count",
    example: "$30,000 of included revenue ÷ 600 orders = $50 AOV.",
    notes: ["Define the revenue field used in the numerator.", "AOV does not measure margin or customer lifetime value.", "Product-mix changes can move AOV even when conversion rate is stable."],
    relatedTerms: ["conversion-rate", "contribution-margin", "mer"],
    relatedGuides: ["shopify-marketing-analytics", "shopify-product-profitability"],
  },
  {
    slug: "contribution-margin",
    term: "Contribution Margin",
    shortDefinition: "Contribution margin is the revenue remaining after subtracting the variable costs included in the merchant's definition.",
    description: "Contribution margin sits between gross revenue and net profit. The exact cost set varies by business and reporting model: product cost, payment fees, fulfillment, discounts, shipping subsidies, returns, and advertising can be included at different stages. Because definitions vary, the dashboard should state which costs are included before comparing contribution across products or periods.",
    formula: "Contribution margin = revenue − included variable costs",
    example: "$100 of revenue − $35 product cost − $10 variable fulfillment/payment costs = $55 contribution before advertising.",
    notes: ["Contribution margin is not necessarily net profit.", "Use compatible currency and cost data.", "Contribution after ads requires defensibly mapped advertising spend when calculated at product level."],
    relatedTerms: ["roas", "aov", "cpa"],
    relatedGuides: ["shopify-product-profitability", "product-level-ad-performance"],
  },
  {
    slug: "attribution-window",
    term: "Attribution Window",
    shortDefinition: "An attribution window is the period after an eligible ad interaction during which a conversion can receive credit under a measurement system's rules.",
    description: "Different platforms and reports can use different click-through and view-through windows. Changing the window can materially change attributed conversions and revenue without changing the underlying Shopify orders. When comparing provider performance, record the attribution settings and avoid treating results generated under different windows as perfectly equivalent.",
    notes: ["Click-through and view-through windows can differ.", "Longer windows can increase credited conversions.", "A provider attribution window does not change Shopify's underlying transaction record."],
    relatedTerms: ["view-through-attribution", "roas", "pixel"],
    relatedGuides: ["meta-ads-attribution-shopify", "shopify-meta-ads"],
  },
  {
    slug: "view-through-attribution",
    term: "View-Through Attribution",
    shortDefinition: "View-through attribution credits a conversion after a person was served or viewed an ad without a qualifying click, according to the provider's attribution rules.",
    description: "View-through attribution can capture conversions that occur after ad exposure without a click, which is relevant for visual and awareness-oriented media. It is also more sensitive to assumptions about exposure and causality. Provider-reported view-through conversions should remain labeled as attributed outcomes rather than being silently presented as proven incremental sales.",
    notes: ["The eligible view definition and time window are provider-specific.", "View-through credit can overlap with other marketing exposure.", "Incrementality requires a different causal measurement approach."],
    relatedTerms: ["attribution-window", "pixel", "roas"],
    relatedGuides: ["meta-ads-attribution-shopify", "shopify-ad-analytics"],
  },
  {
    slug: "capi",
    term: "Conversions API",
    abbreviation: "CAPI",
    shortDefinition: "A Conversions API is a server-side interface used to send eligible conversion or event data from a business system to an advertising platform.",
    description: "In Meta terminology, Conversions API is a server-side event-sharing interface that can complement browser Pixel events. Server-side delivery can improve resilience and event matching when configured correctly, but it does not remove consent, privacy, deduplication, data-quality, or attribution limitations. Similar server-side conversion interfaces exist across advertising ecosystems under different names.",
    notes: ["Server-side does not mean consent-free or privacy-rule-free.", "Browser and server events often require deduplication identifiers.", "Event quality depends on accurate event names, parameters, timing, and matching data."],
    relatedTerms: ["pixel", "attribution-window", "conversion-rate"],
    relatedGuides: ["shopify-meta-ads", "meta-ads-attribution-shopify"],
  },
  {
    slug: "pixel",
    term: "Advertising Pixel",
    shortDefinition: "A pixel is browser-side tracking code that records defined website events and sends eligible event data to an analytics or advertising system.",
    description: "Pixels can observe events such as page views, product views, add-to-cart actions, checkout steps, and purchases when they are correctly installed and permitted to run. Browser restrictions, consent choices, ad blockers, network failures, implementation errors, and identity limitations can reduce observed coverage. Pixel data should therefore be treated as an evidence source rather than a perfect record of every visitor action.",
    notes: ["A first-party pixel and an ad-platform pixel can have different purposes.", "Observed events are not automatically proof that an ad caused the event.", "Consent and privacy requirements depend on jurisdiction and implementation."],
    relatedTerms: ["capi", "attribution-window", "view-through-attribution"],
    relatedGuides: ["meta-ads-attribution-shopify", "shopify-marketing-analytics"],
  },
  {
    slug: "blended-roas",
    term: "Blended ROAS",
    shortDefinition: "Blended ROAS commonly compares store revenue with total paid-media spend across the included channels.",
    description: "Blended ROAS is often used as a business-level paid-growth efficiency ratio. It can reduce dependence on provider-attributed revenue by using one store-side revenue numerator, but it still does not prove which channel caused the revenue. Some teams use the term interchangeably with MER, so the exact formula and included spend should always be visible.",
    formula: "Blended ROAS = store revenue ÷ included paid-media spend",
    example: "$80,000 of Shopify revenue ÷ $20,000 of complete included paid spend = 4.0 blended ROAS.",
    notes: ["Missing channel spend inflates the ratio.", "Mixed currencies need an explicit conversion basis.", "Blended ROAS is not an incrementality measure."],
    relatedTerms: ["mer", "roas", "contribution-margin"],
    relatedGuides: ["blended-roas", "roas-vs-mer"],
  },
  {
    slug: "frequency",
    term: "Ad Frequency",
    shortDefinition: "Ad frequency is the average number of times a measured person or account was served an ad during the selected period, according to the provider's reporting model.",
    description: "Frequency is useful context for creative saturation and audience exposure, especially when reviewed over time with CTR, conversion efficiency, spend, and audience size. There is no universal frequency at which an ad becomes fatigued. Objectives, placements, audience size, funnel stage, offer, and creative format all change the interpretation.",
    notes: ["Frequency is an average and can hide uneven exposure.", "Rising frequency alone does not prove fatigue.", "Use it with creative and conversion trends under comparable conditions."],
    relatedTerms: ["ctr", "cpm", "conversion-rate"],
    relatedGuides: ["ad-fatigue", "creative-analytics"],
  },
  {
    slug: "conversion-rate",
    term: "Conversion Rate",
    shortDefinition: "Conversion rate is the share of an eligible population that completed the defined conversion action.",
    description: "The denominator matters. A storefront conversion rate can use sessions as the denominator; an ad report can use clicks; an email report can use delivered messages or visits. The conversion event also needs a definition, such as purchase, lead, subscription, or checkout. Compare conversion rates only when the event and denominator are consistent.",
    formula: "Conversion rate = conversions ÷ eligible denominator × 100%",
    example: "300 purchases ÷ 10,000 eligible sessions = 3% session-to-purchase conversion rate.",
    notes: ["State the conversion event and denominator.", "Traffic mix can move conversion rate without a site change.", "Product availability, price, offer, and checkout performance can all influence conversion."],
    relatedTerms: ["cpa", "cpc", "aov"],
    relatedGuides: ["shopify-marketing-analytics", "creative-analytics"],
  },
].map((entry) => ({
  ...entry,
  relatedGuides: entry.relatedGuides.filter((slug) => !["shopify-meta-ads", "meta-ads-attribution-shopify"].includes(slug)),
}));

const slugs = glossaryEntries.map((entry) => entry.slug);
const duplicates = slugs.filter((slug, index) => slugs.indexOf(slug) !== index);
if (duplicates.length) throw new Error(`Duplicate glossary slugs: ${[...new Set(duplicates)].join(", ")}`);

const known = new Set(slugs);
for (const entry of glossaryEntries) {
  const missing = entry.relatedTerms.filter((slug) => !known.has(slug));
  if (missing.length) throw new Error(`Unknown related glossary terms for ${entry.slug}: ${missing.join(", ")}`);
}

export const glossaryBySlug = new Map(glossaryEntries.map((entry) => [entry.slug, entry] as const));
export function findGlossaryEntry(slug: string) { return glossaryBySlug.get(slug); }
