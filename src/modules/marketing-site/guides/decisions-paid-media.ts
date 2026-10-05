import type { Guide } from "./types";

const published = "2026-09-30";

export const decisionAndPaidMediaGuides: Guide[] = [
  {
    slug: "product-level-ad-performance",
    category: "Product intelligence",
    title: "Product-Level Ad Performance: Connecting Shopify Products to Paid Media",
    description: "Learn how to analyze ad performance by Shopify product, preserve ambiguous mappings, and combine paid-media evidence with product economics and inventory.",
    excerpt: "Campaigns spend money, but merchants sell products. Product-level ad analysis connects those two hierarchies without pretending every ad maps cleanly to one SKU.",
    keywords: ["product level ad performance", "Shopify product ads analytics", "product advertising analytics", "Product x Ads"],
    published,
    updated: published,
    readingTime: "8 min read",
    sections: [
      {
        heading: "Why product-level analysis is harder than grouping spend by URL.",
        paragraphs: [
          "Shopify identifies products and variants. Advertising platforms organize delivery around campaigns, groups, ads, creatives, catalog entities, asset groups, and landing pages. A single ad can promote one product, several products, a collection, or a brand message with no defensible one-product relationship.",
          "A reliable product-level model therefore needs explicit mapping evidence. Direct catalog identifiers can be strong evidence. Landing pages, creative references, or first-party behavior can support other relationships. When the relationship remains ambiguous, the honest result is unmapped or shared spend—not a forced allocation.",
        ],
        bullets: ["Preserve direct provider/catalog identifiers when available.", "Record the mapping method or provenance.", "Allow many-to-many relationships.", "Keep ambiguous spend separate from exact product spend."],
      },
      {
        heading: "Once mapping is defensible, add Shopify context.",
        paragraphs: [
          "Mapped ad spend becomes more useful beside product revenue, units, refunds, contribution, stock position, and sales history. This changes the decision from a platform-only efficiency question into a commercial question: is paid demand supporting a product the business actually wants to grow?",
          "Contribution-after-ads should only be calculated when product economics, mapped spend, and currency evidence are compatible. Missing spend is not zero spend, and incompatible currencies should not be subtracted from each other without a defined conversion basis.",
        ],
      },
      {
        heading: "Use product-level views for both waste and opportunity.",
        paragraphs: [
          "One use case is identifying products receiving meaningful paid pressure without enough commercial support. The opposite is equally useful: a product can have healthy economics and inventory while receiving little paid exposure, making it a candidate for a controlled test.",
          "Neither condition is an automatic budget instruction. Product-level intelligence should surface the evidence and the decision conflict, then let the merchant account for launches, replenishment, brand strategy, and other context the dataset cannot know.",
        ],
      },
    ],
    faqs: [
      { question: "How do you connect an ad to a Shopify product?", answer: "Use direct catalog or product identifiers where available, then defensible landing-page, creative, or first-party evidence. Preserve the mapping method and leave ambiguous relationships unmapped or many-to-many." },
      { question: "Should shared ad spend be split evenly across products?", answer: "Not unless the business intentionally chooses that model and labels it as an allocation. An equal split is an assumption, not observed evidence." },
      { question: "Can product-level ad performance show profit?", answer: "It can support contribution-after-ads calculations when product economics, mapped spend, and currency data are all available and compatible." },
    ],
    related: ["which-products-to-advertise", "shopify-product-profitability", "inventory-aware-advertising"],
  },
  {
    slug: "which-products-to-advertise",
    category: "Product intelligence",
    title: "Which Shopify Products Should You Advertise? A Data Framework",
    description: "A practical framework for deciding which Shopify products deserve paid-media testing using product economics, demand, creative fit, inventory, and existing ad evidence.",
    excerpt: "The product with the most revenue is not automatically the product that deserves the next advertising dollar. Use a multi-signal framework instead.",
    keywords: ["which products to advertise Shopify", "best Shopify products for ads", "product ad strategy", "Shopify product advertising"],
    published,
    updated: published,
    readingTime: "8 min read",
    sections: [
      {
        heading: "Start with the product's ability to support paid acquisition.",
        paragraphs: [
          "Before looking at an ad account, check the product itself. A product with attractive revenue but thin contribution may have little room for acquisition cost. A product with strong margin but poor conversion may need merchandising or offer work before more traffic. A product with healthy economics but only a few days of stock may be a bad short-term scaling candidate.",
          "The useful question is not 'is this a bestseller?' It is 'does this product have enough commercial strength, conversion evidence, and operational capacity to justify a paid test?'",
        ],
        bullets: ["Contribution or margin headroom.", "Conversion and refund behavior.", "Inventory depth and replenishment context.", "Offer and creative readiness.", "Existing paid evidence, if any."],
      },
      {
        heading: "Separate proven products from test candidates.",
        paragraphs: [
          "A proven product has enough historical commerce and paid-media evidence to support a stronger hypothesis. A test candidate may have healthy store-side signals but little paid exposure. Treating those groups differently prevents a new product from being judged by the same evidence threshold as a mature campaign.",
          "For a new test, define the budget, creative angle, success metric, and stop condition before launch. For an existing product, review whether performance is broad or concentrated in one campaign, audience, or creative.",
        ],
      },
      {
        heading: "Use constraints to prevent false 'winner' labels.",
        paragraphs: [
          "A product can look like a winner while hiding a stock problem, high refund rate, incompatible spend data, or attribution concentration. Strong analytics should surface those constraints beside the positive signal so the merchant knows what must remain true for the opportunity to be attractive.",
          "That turns product ranking into a decision queue: products ready for controlled scale, products needing a new creative test, products constrained by inventory, and products where the evidence is simply incomplete.",
        ],
      },
    ],
    faqs: [
      { question: "Should I advertise my best-selling Shopify product?", answer: "Maybe, but bestseller status alone is insufficient. Check contribution, conversion, refunds, inventory, creative fit, and existing paid performance before increasing budget." },
      { question: "Can a low-volume product still be a good ad candidate?", answer: "Yes. Healthy economics, enough stock, a strong offer, and promising conversion evidence can justify a controlled test even when historical volume is low." },
      { question: "What should stop me from scaling a product?", answer: "Common constraints include low contribution, stock risk, high refunds, fragile creative performance, incomplete mappings, or paid-media results that rely on an attribution assumption you are not comfortable using." },
    ],
    related: ["product-level-ad-performance", "shopify-product-profitability", "creative-analytics"],
  },
  {
    slug: "shopify-product-profitability",
    category: "Product intelligence",
    title: "Shopify Product Profitability: Revenue, Contribution, and Ad Spend",
    description: "Analyze Shopify product profitability beyond revenue by connecting product economics, mapped ad spend, refunds, and inventory with explicit evidence requirements.",
    excerpt: "Product revenue tells you what sold. Product profitability asks how much economic value remains after the costs you choose to include—and whether paid acquisition still fits.",
    keywords: ["Shopify product profitability", "product profit Shopify", "profit after ad spend", "Shopify contribution margin"],
    published,
    updated: published,
    readingTime: "8 min read",
    sections: [
      {
        heading: "Define profitability before comparing products.",
        paragraphs: [
          "Gross profit, contribution margin, contribution after ads, and net profit are not interchangeable. A product dashboard should state which costs are included. At minimum, product-level contribution often starts with revenue minus directly attributable product costs and other variable costs the merchant chooses to model.",
          "Advertising spend adds another evidence requirement: the spend must be mapped defensibly to the product and measured in a compatible currency basis. If either requirement is missing, contribution-after-ads should be unavailable rather than artificially improved by assuming zero spend.",
        ],
        formula: "Illustrative contribution after ads = product revenue − included variable costs − defensibly mapped ad spend",
      },
      {
        heading: "Revenue rank and profitability rank can diverge.",
        paragraphs: [
          "A high-revenue product can require heavy discounting, expensive acquisition, or absorb large refund costs. Another product may generate less revenue but preserve more contribution per order or require less paid support. Looking only at revenue can therefore send budget toward the wrong commercial outcome.",
          "The right ranking depends on the merchant's strategy. A brand can intentionally accept lower first-order contribution when repeat value is strong, but that choice should be explicit rather than hidden inside a gross-revenue leaderboard.",
        ],
      },
      {
        heading: "Add inventory and repeat behavior before making a scaling decision.",
        paragraphs: [
          "Even attractive historical contribution may not support more spend if the product is near stockout. Conversely, a well-stocked product with healthy economics and limited paid exposure may deserve a controlled test. Repeat behavior can also change the acceptable acquisition cost for products that create valuable customer relationships.",
          "Profitability is therefore a strong decision input, not a complete future forecast. Keep the measured time window and included costs visible whenever the metric drives a recommendation.",
        ],
      },
    ],
    faqs: [
      { question: "Is Shopify product revenue the same as product profit?", answer: "No. Revenue is sales value. Profitability depends on the costs included in the calculation, such as product cost, discounts, variable fees, refunds, fulfillment, and advertising." },
      { question: "Can I subtract all ad spend from each product?", answer: "Only spend that can be mapped under a defined allocation model should be assigned to a product. Ambiguous or shared spend should remain separate unless you deliberately apply and label an allocation assumption." },
      { question: "Why would contribution after ads be unavailable?", answer: "Required product cost, mapping, ad-spend, or currency evidence may be missing or incompatible. Unavailable is more accurate than silently treating a missing input as zero." },
    ],
    related: ["product-level-ad-performance", "which-products-to-advertise", "roas"],
  },
  {
    slug: "shopify-meta-ads",
    category: "Paid media",
    title: "Shopify + Meta Ads Analytics: How to Read Both Sources Together",
    description: "Understand how to analyze Shopify and Meta Ads together while preserving account scope, attribution differences, product mappings, and commerce truth.",
    excerpt: "Meta explains performance inside Meta's measurement system; Shopify records store activity. The useful workflow connects them without relabeling one as the other.",
    keywords: ["Shopify Meta Ads", "Facebook Ads Shopify analytics", "Meta Ads Shopify", "Shopify Facebook ads reporting"],
    published,
    updated: published,
    readingTime: "8 min read",
    sections: [
      {
        heading: "Keep Meta attribution and Shopify commerce on separate labels.",
        paragraphs: [
          "Meta can report purchase conversions, conversion value, ROAS, delivery, and creative metrics for the ad account it measures. Shopify records orders, products, refunds, revenue, and inventory in the store. Differences between the systems are normal because attribution windows, identity signals, modeled conversions, and timing differ.",
          "A combined analytics product should make comparison easier without turning Meta-attributed revenue into a renamed Shopify revenue field. The merchant should always be able to identify the source behind a number.",
        ],
      },
      {
        heading: "Respect the authorized ad account all the way down the hierarchy.",
        paragraphs: [
          "A user may have access to several Meta ad accounts. Selecting an account should narrow the data the backend reads, the cache key, the campaigns returned, the product mappings considered, and the report generated. A browser-supplied account identifier is not enough authorization by itself.",
          "That account boundary matters even more when multiple brands or stores are accessible to the same user. Store and advertising-account isolation should be enforced server-side before analytics are calculated.",
        ],
        bullets: ["Authorized account selection.", "Account-scoped campaign and ad reads.", "Account-scoped caches and reports.", "Store-aware product mappings."],
      },
      {
        heading: "Use Product × Ads and creative analysis to explain movement.",
        paragraphs: [
          "If Meta performance changes, drill into campaigns, ad sets, ads, and creatives, then inspect the Shopify products linked by defensible mappings. That reveals whether the result is broad, concentrated in one asset, driven by one product, or constrained by inventory.",
          "This is where a combined model becomes more useful than copying Ads Manager into a different interface: the analysis can connect paid delivery to the business-side product and operational context.",
        ],
      },
    ],
    faqs: [
      { question: "Why do Meta Ads and Shopify report different purchase revenue?", answer: "Meta attributes purchases under its measurement rules; Shopify records store transactions. Attribution windows, identity, modeled conversions, refunds, time zones, and order timing can all produce differences." },
      { question: "Should I trust Shopify or Meta for ROAS?", answer: "Define the question first. Meta ROAS is useful for Meta's attributed performance; a store-revenue-to-spend ratio answers a broader business-efficiency question. Do not silently treat them as the same metric." },
      { question: "Can one Metrico user connect multiple Meta ad accounts?", answer: "The data model can represent multiple advertising accounts, but every analysis should remain scoped to an account the merchant is authorized to use." },
    ],
    related: ["meta-ads-attribution-shopify", "shopify-ad-analytics", "creative-analytics"],
  },
  {
    slug: "meta-ads-attribution-shopify",
    category: "Paid media",
    title: "Meta Ads Attribution vs Shopify: Why the Numbers Differ",
    description: "A practical explanation of why Meta Ads attribution and Shopify sales data differ, what each source means, and how ecommerce teams should investigate the gap.",
    excerpt: "A mismatch between Meta and Shopify is usually a measurement question before it is a data-quality failure.",
    keywords: ["Meta Ads attribution Shopify", "Facebook Ads Shopify discrepancy", "Meta vs Shopify revenue", "Meta attribution"],
    published,
    updated: published,
    readingTime: "7 min read",
    sections: [
      {
        heading: "The systems are not counting the same concept.",
        paragraphs: [
          "Shopify records orders that occurred in the store. Meta attempts to attribute some conversions to ad interactions under the attribution settings and signals available to its system. Those are different data-generating processes, so exact equality should not be expected.",
          "A useful investigation starts by confirming date range, time zone, currency, refund treatment, account scope, attribution window, and whether modeled or view-through conversions are included. Only after those are aligned does it make sense to look for implementation or synchronization failures.",
        ],
        bullets: ["Attribution window and click/view rules.", "Time zone and day boundaries.", "Refund/cancellation treatment.", "Modeled or privacy-constrained signals.", "Cross-device and identity differences."],
      },
      {
        heading: "Do not fix the discrepancy by forcing one universal number.",
        paragraphs: [
          "Collapsing the sources can make a dashboard look cleaner while destroying useful information. Meta-attributed performance helps the merchant understand how Meta sees the channel; Shopify provides the transaction record. First-party behavior can add observed journey evidence, but it is another evidence layer rather than automatic causal proof.",
          "The better pattern is to label each source and make divergence explorable. Large or sudden changes can then trigger a data-quality check without assuming every ordinary difference is an error.",
        ],
      },
      {
        heading: "Use the gap to ask better questions.",
        paragraphs: [
          "If Meta-attributed performance rises while store revenue does not, check whether spend shifted toward returning customers, whether product or inventory conditions changed, whether attribution settings changed, and whether another channel or organic demand moved in the opposite direction. If Shopify rises while Meta falls, review channel mix, email, direct traffic, organic demand, and tracking health.",
          "The goal is not to make the two sources agree cosmetically. It is to understand what changed in the business and whether the advertising decision remains supported.",
        ],
      },
    ],
    faqs: [
      { question: "Should Meta Ads purchases equal Shopify orders?", answer: "No. Meta attributes conversions to ads; Shopify records store orders. Their definitions and identity systems differ." },
      { question: "Does a large discrepancy always mean the Pixel is broken?", answer: "No. First check scope, time zone, attribution window, refunds, modeled conversions, and channel mix. Tracking problems are one possible cause, not the only one." },
      { question: "Can first-party tracking solve attribution perfectly?", answer: "No. First-party observation can improve journey evidence, but causality and cross-device identity still have limitations. Keep observed behavior distinct from provider attribution and causal claims." },
    ],
    related: ["shopify-meta-ads", "roas", "shopify-ad-reporting"],
  },
  {
    slug: "creative-analytics",
    category: "Creative intelligence",
    title: "Ad Creative Analytics: What Shopify Brands Should Measure",
    description: "A practical guide to creative analytics for ecommerce: evaluate delivery, engagement, conversion evidence, product context, and creative deterioration without relying on one KPI.",
    excerpt: "A creative is not a CTR number. Evaluate the asset inside its campaign, audience, offer, product, time window, and downstream business context.",
    keywords: ["creative analytics", "ad creative analytics", "ecommerce creative performance", "Shopify creative analytics"],
    published,
    updated: published,
    readingTime: "8 min read",
    sections: [
      {
        heading: "Measure creative by the job it is expected to do.",
        paragraphs: [
          "A prospecting video designed to earn attention should not be judged by exactly the same early-funnel metrics as a retargeting product ad. Start with the campaign objective and funnel stage, then read delivery and engagement metrics beside downstream conversion evidence.",
          "CTR, CPC, CPM, frequency, spend, conversion rate, CPA, and provider-attributed revenue can all matter, but none proves that the asset alone caused the outcome. Audience, offer, placement, budget, product, and campaign structure remain part of the system.",
        ],
      },
      {
        heading: "Look for patterns across time and related assets.",
        paragraphs: [
          "A single good day can be noise. Stronger creative evidence comes from sustained performance, repeated results across related ads or audiences, and a pattern that survives reasonable changes in spend. Likewise, deterioration is more credible when multiple signals move together over time.",
          "Creative analysis should preserve the parent campaign and ad so the merchant can distinguish an asset problem from a delivery or audience problem.",
        ],
        bullets: ["Performance trend rather than one snapshot.", "Spend and impression depth sufficient for the comparison.", "Parent campaign and group context.", "Product and offer context where mapped."],
      },
      {
        heading: "Turn analytics into a learning library, not just a leaderboard.",
        paragraphs: [
          "The most valuable output is often the pattern behind a strong asset: hook, format, product angle, creator style, offer, proof element, or visual structure. Record what was tested and whether the pattern repeated instead of merely copying the current top creative.",
          "That approach improves the next test while acknowledging that creative performance can decay as audience exposure and market context change.",
        ],
      },
    ],
    faqs: [
      { question: "What is the best metric for ad creative?", answer: "There is no single best metric. Use metrics that match the objective and funnel stage, then read them with downstream conversion and commerce evidence." },
      { question: "Is high CTR enough to call a creative a winner?", answer: "No. High CTR can coexist with poor conversion, weak product economics, or expensive acquisition. It is an engagement signal, not a complete business verdict." },
      { question: "Should creatives be compared across platforms?", answer: "Only where the formats, objectives, audiences, and metrics are comparable. Keep provider-specific delivery and attribution differences visible." },
    ],
    related: ["ad-fatigue", "shopify-meta-ads", "product-level-ad-performance"],
  },
  {
    slug: "ad-fatigue",
    category: "Creative intelligence",
    title: "Ad Fatigue: How to Detect Creative Deterioration Without Guessing",
    description: "Learn which observable patterns can suggest ad fatigue, what else can cause performance decline, and how Shopify brands can test the hypothesis safely.",
    excerpt: "Fatigue is a hypothesis about why an ad deteriorated. Analytics can surface the pattern; it should not pretend to observe customer boredom directly.",
    keywords: ["ad fatigue", "creative fatigue", "Facebook ad fatigue", "ad fatigue metrics"],
    published,
    updated: published,
    readingTime: "7 min read",
    sections: [
      {
        heading: "Describe the observable pattern before naming the cause.",
        paragraphs: [
          "A common fatigue pattern is rising frequency combined with weaker click-through rate, higher acquisition cost, lower conversion efficiency, or declining response over a meaningful period. That pattern can justify a fatigue hypothesis, but it does not prove that repeated exposure is the only cause.",
          "Offer changes, seasonality, audience expansion, budget changes, placement mix, landing-page issues, product availability, competitor activity, and measurement changes can produce similar symptoms. Good creative intelligence reports the movement first and the hypothesis second.",
        ],
      },
      {
        heading: "Use comparable windows and enough delivery depth.",
        paragraphs: [
          "A small ad can swing dramatically from a handful of conversions. Before declaring deterioration, compare similar periods, verify spend and impression volume, and check whether the campaign or audience changed at the same time. Segment by creative and parent structure so one weak ad does not contaminate the conclusion for the whole concept.",
          "If frequency is available, use it as context rather than a universal threshold. Different audiences and creative formats tolerate repeated exposure differently.",
        ],
        bullets: ["Comparable date windows.", "Enough spend/impressions to reduce noise.", "No major objective or audience change hidden inside the comparison.", "Multiple supporting signals, not one threshold."],
      },
      {
        heading: "Test the fatigue hypothesis instead of reacting blindly.",
        paragraphs: [
          "A merchant can introduce a new variation, rotate the hook, refresh the opening, change the offer framing, or shift the creative mix while preserving enough control to observe what changes. If performance improves after the refresh under comparable conditions, the fatigue hypothesis gains support.",
          "The point of the alert is not to command 'turn this off.' It is to prioritize an asset for investigation and make the evidence behind that priority visible.",
        ],
      },
    ],
    faqs: [
      { question: "What frequency means an ad is fatigued?", answer: "There is no universal frequency threshold. Audience size, funnel stage, format, offer, and campaign goal all matter. Look for frequency together with deteriorating performance signals." },
      { question: "Can ad fatigue happen with low frequency?", answer: "Performance can deteriorate at low frequency for many reasons, but calling that fatigue is less supported. Investigate audience, offer, landing page, product, and measurement changes as well." },
      { question: "Should I pause a fatigued ad immediately?", answer: "Not automatically. Confirm the pattern, check business context, and consider a controlled creative refresh or rotation before making a large budget change." },
    ],
    related: ["creative-analytics", "shopify-meta-ads", "which-products-to-advertise"],
  },
  {
    slug: "inventory-aware-advertising",
    category: "Inventory intelligence",
    title: "Inventory-Aware Advertising for Shopify: When Stock Should Change the Ad Decision",
    description: "Learn how Shopify inventory, sales velocity, replenishment context, and product-level ad evidence can prevent paid-media decisions from ignoring stock constraints.",
    excerpt: "Advertising can accelerate demand faster than operations can replenish it. Inventory-aware analysis makes that constraint visible before the campaign decision is made.",
    keywords: ["inventory aware advertising", "Shopify inventory ads", "low stock advertising", "inventory ad spend"],
    published,
    updated: published,
    readingTime: "8 min read",
    sections: [
      {
        heading: "The same ad performance can imply a different action at different stock levels.",
        paragraphs: [
          "A product with strong paid-media evidence and months of inventory may support a controlled scale test. The same performance on a product with a few days of stock can create a stockout, disrupt customer acquisition, or waste spend on an item that becomes unavailable before the campaign adapts.",
          "Inventory therefore acts as a decision modifier. It does not replace ad performance; it changes how much demand the business can responsibly or strategically absorb.",
        ],
      },
      {
        heading: "Protect inventory recommendations from missing data.",
        paragraphs: [
          "Unknown inventory is not zero inventory, and unknown sales velocity is not zero demand. Products with disabled tracking, incomplete historical orders, missing locations, or insufficient history should not be labeled overstock or weak-demand simply because a field is absent.",
          "Inventory-aware rules should specify the evidence they require. If history completeness or velocity is required and unavailable, the recommendation should abstain rather than invent a confident conclusion.",
        ],
        bullets: ["Tracked inventory status.", "Relevant locations included.", "Sufficient sales history for velocity-based rules.", "Defensible product-level ad mappings.", "Explicit unavailable state when a required input is missing."],
      },
      {
        heading: "Surface the conflict; let operations supply the context.",
        paragraphs: [
          "A low-stock alert cannot know that a shipment arrives tomorrow unless the system has that replenishment data. It also cannot know that a brand intentionally wants to sell out a launch. The responsible recommendation is to show the conflict between paid pressure and current stock, then let the merchant add operational context.",
          "This makes inventory intelligence useful without turning it into an automatic ad kill switch. Future provider-write actions should remain explicit, permissioned, and reviewable.",
        ],
      },
    ],
    faqs: [
      { question: "Should ads be paused when a Shopify product is low stock?", answer: "Not automatically. Replenishment timing, acquisition goals, substitutes, margin, and launch strategy can justify continued spend. The important step is making the conflict visible early." },
      { question: "Can inventory data identify overstock?", answer: "Only when stock, sales history, and the velocity assumptions required by the rule are reliable. Missing velocity should not be treated as zero demand." },
      { question: "What if an ad promotes several products?", answer: "Inventory-aware conclusions should respect many-to-many or ambiguous mappings. Do not assign all ad pressure to one product without evidence." },
    ],
    related: ["product-level-ad-performance", "which-products-to-advertise", "shopify-ad-analytics"],
  },
];
