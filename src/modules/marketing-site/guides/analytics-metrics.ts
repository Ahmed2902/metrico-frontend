import type { Guide } from "./types";

const published = "2026-09-30";

export const analyticsAndMetricGuides: Guide[] = [
  {
    slug: "shopify-ad-analytics",
    category: "Shopify analytics",
    title: "Shopify Ad Analytics: What to Measure Beyond ROAS",
    description: "A practical guide to Shopify ad analytics: connect store revenue, products, contribution, inventory, and provider-attributed ad metrics without flattening different sources.",
    excerpt: "A useful Shopify ad view does more than repeat Ads Manager. It connects paid-media evidence to store-side outcomes and makes the measurement boundaries visible.",
    keywords: ["Shopify ad analytics", "Shopify advertising analytics", "ecommerce ad analytics", "Shopify ROAS"],
    published,
    updated: published,
    readingTime: "8 min read",
    sections: [
      {
        heading: "Start by separating commerce truth from advertising attribution.",
        paragraphs: [
          "Shopify and an ad platform answer different questions. Shopify records what happened in the store: orders, products, refunds, revenue, customers, and inventory. Meta, Google Ads, and TikTok report what their own measurement systems attribute to advertising activity. Those numbers can legitimately differ because the sources use different identity, attribution windows, conversion rules, time zones, and modeled signals.",
          "A strong analytics workflow keeps the source of every metric visible. Instead of asking which platform is 'right' in the abstract, ask what each metric is designed to represent and whether it is suitable for the decision you are making. Provider-attributed revenue can help optimize inside a channel; Shopify revenue can anchor the business-side outcome.",
        ],
        bullets: ["Label provider-attributed conversions by provider.", "Keep Shopify orders and revenue separate from attribution claims.", "Use one explicit date and currency context per analysis.", "Treat missing evidence as unavailable rather than zero."],
      },
      {
        heading: "Measure the hierarchy, then connect it to products.",
        paragraphs: [
          "Account-level ROAS can hide the shape of performance. One campaign may carry the account, one ad may carry the campaign, and one product may absorb most of the demand. A useful workflow lets you move from account to campaign, group, ad, and creative, then connect defensible product mappings back to Shopify.",
          "Product-level context changes the question from 'which campaign has the best ROAS?' to 'which products are receiving spend, what commercial outcome is associated with that spend, and can the product support more demand?' That opens the door to contribution, inventory, refunds, and merchandising context that an ad platform cannot supply by itself.",
        ],
        bullets: ["Spend and attributed outcomes by advertising entity.", "Product mappings with ambiguity preserved.", "Shopify revenue, units, refunds, and contribution context.", "Inventory status when tracking is trustworthy."],
      },
      {
        heading: "Use a review sequence instead of a wall of KPIs.",
        paragraphs: [
          "The most useful analytics experience usually starts with movement: what changed versus the prior comparable period? Then it narrows to concentration: which campaigns, ads, creatives, or products explain most of the change? Finally it checks constraints such as inventory, margin, currency compatibility, or missing mappings before recommending an action.",
          "That sequence reduces metric hunting. It also prevents a common mistake: making a budget decision from a single efficiency number without checking whether the product, stock position, or source semantics support the conclusion.",
        ],
      },
    ],
    faqs: [
      { question: "What metrics should Shopify brands track for ads?", answer: "Track spend and delivery metrics from the provider, store-side revenue and product outcomes from Shopify, and derived efficiency or contribution metrics only when their required inputs are compatible. Product mappings and inventory can materially change the decision." },
      { question: "Why does Shopify revenue differ from Meta or Google Ads revenue?", answer: "The systems use different attribution rules, identity signals, windows, and conversion logic. A difference does not automatically mean one source is broken." },
      { question: "Is ROAS enough for Shopify ad analytics?", answer: "No. ROAS is useful but can hide margin, refunds, inventory constraints, concentration, and attribution differences. It should be read in context." },
    ],
    related: ["roas", "product-level-ad-performance", "shopify-ad-reporting"],
  },
  {
    slug: "shopify-marketing-analytics",
    category: "Shopify analytics",
    title: "Shopify Marketing Analytics: A Decision Framework for Paid Growth",
    description: "Build a Shopify marketing analytics framework around store outcomes, paid-media evidence, product economics, first-party behavior, and explicit measurement boundaries.",
    excerpt: "Marketing analytics becomes useful when it organizes evidence around decisions rather than collecting every metric into one dashboard.",
    keywords: ["Shopify marketing analytics", "ecommerce marketing analytics", "Shopify marketing dashboard", "paid growth analytics"],
    published,
    updated: published,
    readingTime: "8 min read",
    sections: [
      {
        heading: "Define the decision before choosing the metric.",
        paragraphs: [
          "A founder deciding whether to increase total paid spend, a media buyer reviewing a campaign, and a merchandiser deciding which product to push are not asking the same question. A useful analytics model starts with the decision, then selects the evidence needed for that decision.",
          "For total paid-growth efficiency, blended spend and store revenue may be useful. For an in-channel optimization, provider-attributed conversions and cost metrics matter. For a product decision, Shopify economics, mapped spend, and inventory can matter more than account-level performance.",
        ],
        bullets: ["Business question first.", "Source-appropriate metric second.", "Entity and time scope third.", "Action only after checking constraints."],
      },
      {
        heading: "Use four evidence layers.",
        paragraphs: [
          "A practical Shopify marketing stack can be thought of as four layers: commerce facts from Shopify; provider-native paid-media evidence; first-party storefront behavior when intentionally collected; and derived intelligence such as mappings, trends, or recommendations. The layers should connect without losing their provenance.",
          "This structure makes disagreement useful. If an ad provider reports strong conversions while Shopify product revenue is weak, the analytics system should expose the difference for investigation instead of averaging it away.",
        ],
        bullets: ["Commerce: orders, revenue, products, refunds, inventory.", "Paid media: spend, delivery, attributed outcomes, creative evidence.", "First party: observed sessions and funnel behavior when enabled.", "Derived: mappings, trends, thresholds, and recommendations."],
      },
      {
        heading: "Build a recurring operating cadence.",
        paragraphs: [
          "Daily review should focus on delivery failures, extreme movement, inventory conflicts, and obvious data-quality issues. Weekly review can examine product, campaign, and creative trends. Monthly review can step back to blended efficiency, product mix, customer value, channel mix, and whether the measurement setup still matches the business.",
          "This cadence prevents the analytics product from becoming a feed of alerts. Not every movement deserves action, and not every long-term decision should be made from yesterday's data.",
        ],
      },
    ],
    faqs: [
      { question: "What is Shopify marketing analytics?", answer: "It is the practice of analyzing store outcomes and marketing evidence together so acquisition, product, merchandising, and budget decisions are grounded in the same business context." },
      { question: "Should all marketing data be combined into one number?", answer: "No. Some metrics can be normalized safely, while attribution and source-specific measurements should remain labeled. Combining incompatible evidence can create false precision." },
      { question: "How often should a Shopify brand review marketing analytics?", answer: "Operational delivery and inventory issues may need daily review; campaign, product, and creative patterns are often more useful weekly; strategic efficiency and channel mix benefit from longer windows." },
    ],
    related: ["shopify-ad-analytics", "mer", "inventory-aware-advertising"],
  },
  {
    slug: "shopify-ad-reporting",
    category: "Shopify analytics",
    title: "Shopify Ad Reporting: How to Build a Source-Aware Paid-Media Report",
    description: "Learn how to structure Shopify ad reporting so campaign, creative, product, inventory, and commerce evidence stays useful and source-aware.",
    excerpt: "A good report explains what changed and where to investigate next. It should not hide missing data behind a complete-looking dashboard.",
    keywords: ["Shopify ad reporting", "Shopify marketing report", "ecommerce advertising report", "paid media reporting"],
    published,
    updated: published,
    readingTime: "7 min read",
    sections: [
      {
        heading: "A report needs scope before it needs charts.",
        paragraphs: [
          "Every report should make the date range, comparison period, advertising account, provider, currency, and time-zone assumptions clear. Without those boundaries, two correct screens can appear to disagree simply because they are measuring different slices of the business.",
          "The scope should travel with drill-down views and cached results. If a merchant selects one ad account, downstream campaign, creative, Product × Ads, and report data should remain inside that authorized account.",
        ],
      },
      {
        heading: "Organize the report from outcome to explanation.",
        paragraphs: [
          "Start with store and paid-media movement, then show the entities that explain the change. Campaign and creative summaries should link to the product and commerce context when mappings exist. Product sections should reveal whether advertising, contribution, refunds, or inventory materially changes the interpretation.",
          "This structure makes the report navigable. A merchant does not need every metric on the first screen; they need a reliable path from a change to the evidence underneath it.",
        ],
        bullets: ["Business outcome summary.", "Provider/account performance movement.", "Campaign and creative contributors.", "Product × Ads and inventory context.", "Data limitations and unavailable metrics."],
      },
      {
        heading: "Make unavailable states part of the report design.",
        paragraphs: [
          "A professional report should be comfortable saying that a value is unavailable. Missing product mapping, incompatible currency, incomplete history, or an unconnected provider should not become zero simply to make every card render.",
          "Clear unavailable states protect downstream calculations and make the report easier to trust because the merchant can distinguish 'nothing happened' from 'we do not have enough evidence to say.'",
        ],
      },
    ],
    faqs: [
      { question: "What should a Shopify ad report include?", answer: "Include clear scope, store outcomes, provider-native paid-media metrics, campaign and creative contributors, product-level context, inventory where relevant, and visible data limitations." },
      { question: "Should ad reports use Shopify or ad-platform revenue?", answer: "Use the source appropriate to the question and label it. Shopify revenue and provider-attributed revenue should not be silently treated as the same measure." },
      { question: "How should missing data appear in a report?", answer: "As unavailable or incomplete when the required evidence is absent. Zero should be reserved for a known measured zero." },
    ],
    related: ["shopify-ad-analytics", "blended-roas", "shopify-meta-ads"],
  },
  {
    slug: "roas",
    category: "Metrics",
    title: "ROAS: Formula, Examples, and the Shopify Context It Misses",
    description: "Understand ROAS, its formula, how to calculate it, why provider ROAS can differ from store outcomes, and what Shopify brands should check before scaling.",
    excerpt: "ROAS is advertising return divided by ad spend. The formula is simple; the difficult part is deciding what counts as return and what decision the number should support.",
    keywords: ["ROAS", "ROAS formula", "Shopify ROAS", "return on ad spend"],
    published,
    updated: published,
    readingTime: "7 min read",
    sections: [
      {
        heading: "What is ROAS?",
        paragraphs: [
          "Return on ad spend measures the revenue credited to advertising relative to the amount spent. A ROAS of 3.0 means the measurement source credits three units of revenue for every one unit of ad spend in the selected scope and period.",
          "The important phrase is 'the measurement source credits.' Meta ROAS, Google Ads ROAS, and a store-derived revenue-to-spend calculation can use different conversion credit. Always label which source supplied the numerator.",
        ],
        formula: "ROAS = attributed revenue ÷ ad spend",
      },
      {
        heading: "Example: why a 4.0 ROAS may not mean 4× business return.",
        paragraphs: [
          "Suppose an ad platform reports $20,000 of attributed purchase value from $5,000 of spend. The provider ROAS is 4.0. That does not mean the business earned $15,000 of profit. Product cost, shipping subsidies, discounts, refunds, payment fees, overhead, and attribution overlap are outside the basic formula.",
          "ROAS is therefore most useful as an advertising efficiency signal inside a known measurement model. Product contribution and store-side economics are needed for a profitability decision.",
        ],
      },
      {
        heading: "Check four things before scaling from ROAS.",
        paragraphs: [
          "First, confirm the time window and attribution source. Second, check whether the performance is concentrated in one campaign, ad, creative, or product. Third, look at product economics and inventory. Fourth, compare the platform story with Shopify business outcomes.",
          "A strong ROAS can still be a poor scaling signal if inventory is constrained, margin is weak, refunds are high, or the result depends on a narrow asset that is already deteriorating.",
        ],
        bullets: ["Attribution source and window.", "Concentration by campaign, creative, and product.", "Product margin and contribution context.", "Inventory and operational capacity."],
      },
    ],
    faqs: [
      { question: "What is a good ROAS?", answer: "There is no universal good ROAS. The break-even level depends on gross margin, contribution, repeat purchases, refunds, overhead, and growth strategy." },
      { question: "Can ROAS be above 100%?", answer: "ROAS is often expressed as a ratio such as 3.0× or as 300%. Both represent three units of attributed revenue per unit of spend." },
      { question: "Why is Meta ROAS different from Shopify?", answer: "Meta uses its own attribution system, while Shopify records store transactions. Identity, attribution windows, time zones, refunds, and modeled conversions can create differences." },
    ],
    related: ["mer", "roas-vs-mer", "shopify-product-profitability"],
  },
  {
    slug: "mer",
    category: "Metrics",
    title: "MER: Marketing Efficiency Ratio for Shopify Brands",
    description: "Learn the MER formula, when Shopify brands use it, how it differs from channel ROAS, and why store revenue and total marketing spend need consistent scope.",
    excerpt: "MER compares a broad revenue measure with a broad marketing-spend measure. It is useful for the business-level view, but only when the numerator and denominator use a consistent scope.",
    keywords: ["MER marketing efficiency ratio", "MER formula", "Shopify MER", "blended marketing efficiency"],
    published,
    updated: published,
    readingTime: "6 min read",
    sections: [
      {
        heading: "What is MER?",
        paragraphs: [
          "Marketing Efficiency Ratio is commonly used by ecommerce teams to compare total revenue with total marketing or advertising spend over the same period. Unlike provider ROAS, MER is usually intended as a blended business-level efficiency view rather than a claim about which channel caused each order.",
          "Because teams use the term differently, define your version. Some brands divide total store revenue by total paid-media spend. Others use a broader marketing-cost denominator. Consistency matters more than the label.",
        ],
        formula: "Common ecommerce MER = total store revenue ÷ total paid-media spend",
      },
      {
        heading: "Example and interpretation.",
        paragraphs: [
          "If Shopify records $100,000 of revenue during a month and the brand spends $25,000 across the paid channels included in its definition, MER is 4.0. That tells you the business generated four dollars of store revenue per dollar of included spend during that period.",
          "It does not prove that paid media caused all $100,000. Organic, email, direct, returning customers, seasonality, and other demand sources can contribute. MER is an operating efficiency ratio, not an attribution model.",
        ],
      },
      {
        heading: "Use MER for the business view and lower-level metrics for diagnosis.",
        paragraphs: [
          "MER can answer whether blended paid-growth efficiency is moving in the right direction, but it cannot explain why. If MER deteriorates, drill into channel spend, campaign movement, product mix, conversion rate, AOV, inventory, and customer behavior.",
          "The ratio becomes especially misleading when the spend denominator is incomplete. If one paid channel is disconnected or the currencies are incompatible, the calculation should be marked incomplete rather than presented as a clean blended number.",
        ],
      },
    ],
    faqs: [
      { question: "Is MER the same as blended ROAS?", answer: "Teams often use the terms similarly when both mean total store revenue divided by total paid-media spend. Define the formula explicitly because terminology varies." },
      { question: "Does MER measure incrementality?", answer: "No. MER is a blended efficiency ratio and does not prove how much revenue was caused by advertising." },
      { question: "What should I do if one channel's spend is missing?", answer: "Do not present the result as complete MER. Mark the denominator incomplete or calculate only a clearly labeled subset." },
    ],
    related: ["roas", "roas-vs-mer", "blended-roas"],
  },
  {
    slug: "roas-vs-mer",
    category: "Metrics",
    title: "ROAS vs MER: Which Metric Should a Shopify Brand Use?",
    description: "Compare ROAS and MER for Shopify paid growth: attribution scope, formulas, use cases, limitations, and when each metric supports a different decision.",
    excerpt: "ROAS is usually narrower and attribution-based. MER is usually broader and business-level. They are complementary when their scopes are explicit.",
    keywords: ["ROAS vs MER", "MER vs ROAS", "Shopify ROAS MER", "marketing efficiency ratio vs ROAS"],
    published,
    updated: published,
    readingTime: "7 min read",
    sections: [
      {
        heading: "ROAS and MER answer different levels of the problem.",
        paragraphs: [
          "Provider ROAS asks how much conversion value a platform credits to a defined amount of ad spend. MER usually asks how much store revenue the business generated relative to a broader paid-media spend total. One is useful inside a provider or campaign context; the other gives a blended operating view.",
          "The mistake is using either metric outside its scope. A Meta campaign ROAS should not be treated as total business profitability. MER should not be used to decide which individual creative caused a result.",
        ],
        bullets: ["ROAS: narrower, attribution-dependent, useful for channel/entity optimization.", "MER: broader, store-revenue based, useful for blended efficiency.", "Neither metric alone equals profit or incrementality."],
      },
      {
        heading: "Use both in a diagnostic sequence.",
        paragraphs: [
          "Start with the business-level question. If MER changes, check which paid channels changed spend and outcome. Then inspect provider ROAS or cost metrics, campaign structure, creative movement, and product mix. Finally check Shopify economics and inventory before deciding what to change.",
          "This lets MER identify that the system moved and ROAS help locate where paid-media efficiency moved, without asking either ratio to explain the entire business.",
        ],
      },
      {
        heading: "Protect both calculations from incomplete denominators.",
        paragraphs: [
          "If ad spend is missing, cross-currency, or scoped to only part of the business, efficiency metrics can look artificially strong. Good analytics systems preserve those limitations and either label the subset precisely or decline to calculate the full ratio.",
        ],
      },
    ],
    faqs: [
      { question: "Which is better: ROAS or MER?", answer: "Neither is universally better. ROAS is more useful for attribution-scoped paid-media optimization; MER is more useful for blended business efficiency. Use the metric that matches the decision." },
      { question: "Can MER replace attribution?", answer: "No. MER is intentionally blended and does not tell you which channel or touchpoint caused revenue." },
      { question: "Can a brand have good ROAS and worsening MER?", answer: "Yes. Spend mix, organic demand, attribution overlap, product mix, or missing cost can make provider ROAS and blended efficiency move differently." },
    ],
    related: ["roas", "mer", "shopify-ad-analytics"],
  },
  {
    slug: "blended-roas",
    category: "Metrics",
    title: "Blended ROAS for Shopify: Formula, Scope, and Common Mistakes",
    description: "Understand blended ROAS for Shopify, how it relates to MER, what data belongs in the denominator, and why missing-channel spend creates false precision.",
    excerpt: "Blended ROAS can give a useful high-level paid-growth view, but only when store revenue and the included ad-spend total refer to the same period and known scope.",
    keywords: ["blended ROAS", "Shopify blended ROAS", "blended ROAS formula", "ecommerce blended ROAS"],
    published,
    updated: published,
    readingTime: "6 min read",
    sections: [
      {
        heading: "Define blended ROAS before publishing it.",
        paragraphs: [
          "In ecommerce, blended ROAS often means store revenue divided by total paid-media spend across included channels. That makes it mathematically similar to a common definition of MER. Other teams use different revenue or cost scopes, so the dashboard should state the exact formula.",
          "The numerator and denominator should cover the same date range, compatible currency basis, and intended business scope. A partial denominator makes the ratio look stronger than it is.",
        ],
        formula: "Blended ROAS = store revenue ÷ included paid-media spend",
      },
      {
        heading: "Blended does not mean attribution solved.",
        paragraphs: [
          "Blended ROAS avoids double-counting provider-attributed revenue because it can use one store-side revenue numerator, but it still does not tell you what caused each order. Organic, returning, email, affiliate, direct, and offline effects can all contribute to revenue while paid spend sits in the denominator.",
          "Use blended ROAS as an operating efficiency trend. Use channel and entity analysis to diagnose movement, and use incrementality methods if the question is causal lift.",
        ],
      },
      {
        heading: "Watch for three silent errors.",
        paragraphs: [
          "First, a disconnected ad account can remove spend without removing store revenue. Second, cross-currency accounts can make arithmetic meaningless without an explicit FX basis. Third, changed refund or revenue definitions can make historical comparisons inconsistent. A reliable analytics system should flag those situations.",
        ],
        bullets: ["Incomplete provider or account coverage.", "Mixed currencies without a defined conversion basis.", "Inconsistent revenue/refund definitions across periods."],
      },
    ],
    faqs: [
      { question: "Is blended ROAS the same as platform ROAS?", answer: "No. Platform ROAS usually uses provider-attributed conversion value. Blended ROAS commonly uses store revenue and spend across multiple paid channels." },
      { question: "Is blended ROAS the same as MER?", answer: "Often, but not always. Teams use the terms differently, so define the numerator and denominator on the page or report." },
      { question: "Can I calculate blended ROAS with only Meta connected?", answer: "You can calculate a Meta-only store-revenue-to-Meta-spend ratio if clearly labeled, but it should not be presented as complete blended paid-media efficiency if other paid channels exist." },
    ],
    related: ["mer", "roas-vs-mer", "shopify-ad-reporting"],
  },
];
