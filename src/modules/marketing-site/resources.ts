import { STRIDE_PRICING } from "@/shared/config/pricing";
import { launchFeatures } from "@/shared/config/features";
import type { MarketingPage } from "./content";

export type ResourceSection = {
  title: string;
  intro: string;
  bullets: string[];
};

export type ResourcePage = MarketingPage & {
  sections: ResourceSection[];
};

export const templatePages: ResourcePage[] = [
  {
    slug: "meta-ads-audit",
    eyebrow: "Free template",
    title: "Meta Ads audit template for Shopify brands.",
    description: "A structured Meta Ads audit template covering account scope, campaign delivery, creative evidence, product economics, attribution, and inventory context.",
    summary: "Audit the evidence in the same order Metrico investigates paid growth: confirm scope first, then delivery, commerce impact, product mapping, creative patterns, and operational constraints.",
    points: [
      { title: "Scope before conclusions", body: "Record account, currency, date range, attribution settings, and Shopify comparison period before judging performance." },
      { title: "Separate platform and store truth", body: "Keep Meta-attributed outcomes separate from Shopify orders and revenue instead of forcing them to reconcile into one number." },
      { title: "Finish at product level", body: "Review which Shopify products the spend is actually promoting, their economics, and whether inventory can support more demand." },
    ],
    sections: [
      { title: "1. Account and measurement", intro: "Write these down before opening campaign tables.", bullets: ["Ad account and currency", "Audit date range and comparison range", "Meta attribution setting used for the review", "Shopify timezone and store currency", "Pixel/CAPI status and any known tracking changes", "Known promotions, launches, stockouts, or site incidents"] },
      { title: "2. Campaign and creative review", intro: "Identify concentration, deterioration, and unsupported conclusions.", bullets: ["Spend and delivery by campaign", "CPA/ROAS as provider-reported evidence", "Creative spend concentration", "Creatives with sustained deterioration rather than one-day noise", "Campaigns with meaningful spend but weak commercial support", "Any missing or incompatible evidence that blocks a conclusion"] },
      { title: "3. Shopify product reality", intro: "Bring the store back into the decision.", bullets: ["Products mapped to the audited spend", "Shopify revenue/orders for those products", "Contribution or margin evidence where available", "Current inventory and observed sales velocity", "Products receiving paid support while unavailable or constrained", "Products with stronger economics that receive little mapped support"] },
      { title: "4. Decision queue", intro: "Turn the audit into a small action list.", bullets: ["Protect: evidence worth preserving", "Investigate: mismatches that need another read", "Test: products or creatives with a defensible hypothesis", "Fix data: mappings/freshness/tracking gaps", "Do not act: conclusions blocked by missing or incompatible evidence"] },
    ],
  },
  {
    slug: "shopify-ad-report",
    eyebrow: "Free template",
    title: "Shopify paid-growth report template.",
    description: "A practical weekly Shopify advertising report template that keeps commerce truth, provider attribution, product economics, and inventory evidence distinct.",
    summary: "Use one report to answer what changed, where paid media contributed evidence, which products mattered, and what deserves investigation next—without turning every source into one blended number.",
    points: [
      { title: "Executive view", body: "Start with Shopify revenue, compatible paid spend, contribution context, and the few changes that require attention." },
      { title: "Provider view", body: "Break Meta, TikTok, and Google evidence out by provider/account/currency before any cross-channel interpretation." },
      { title: "Decision view", body: "End with product, inventory, creative, and campaign questions rather than a screenshot collection." },
    ],
    sections: [
      { title: "Weekly summary", intro: "Keep this short enough for a founder to read first.", bullets: ["Shopify net revenue and order trend", "Compatible paid spend by provider", "MER or contribution-after-ads only where inputs are compatible", "Top positive change", "Top risk", "Top data limitation"] },
      { title: "Paid-media evidence", intro: "Provider-reported outcomes belong in provider context.", bullets: ["Spend and attributed outcomes by provider", "Campaigns driving the largest change", "Creative/asset changes worth investigating", "Account/currency/date scope", "Attribution-window notes when they materially affect interpretation"] },
      { title: "Product and inventory", intro: "Connect media to what is actually being sold.", bullets: ["Top Shopify products by commercial outcome", "Mapped paid spend by product where defensible", "Low-stock products under paid pressure", "Products with weak economics and material spend", "Products with strong economics and available inventory worth testing"] },
    ],
  },
  {
    slug: "creative-testing",
    eyebrow: "Free template",
    title: "Paid-social creative testing template.",
    description: "A creative testing template for Shopify brands that separates the hypothesis, delivery evidence, provider-attributed response, and Shopify product context.",
    summary: "Treat a creative test as a documented hypothesis with a defined decision rule—not a sequence of ads launched until one chart turns green.",
    points: [
      { title: "One hypothesis", body: "State what changed—hook, angle, format, offer, product, or audience—before the test starts." },
      { title: "Enough delivery", body: "Do not declare a winner from a tiny or structurally different sample." },
      { title: "Commerce context", body: "A strong provider signal still needs product economics and inventory context before it becomes a scaling decision." },
    ],
    sections: [
      { title: "Test card", intro: "Create one card per deliberate creative experiment.", bullets: ["Hypothesis", "Creative variable being changed", "Product(s) promoted", "Audience/campaign context", "Start date", "Minimum delivery threshold before review", "Primary provider metric", "Shopify-side validation metric", "Stop/continue/iterate rule"] },
      { title: "Review notes", intro: "Record the result without rewriting the hypothesis after the fact.", bullets: ["Delivery achieved", "Provider-attributed response", "Spend concentration", "Product-level Shopify outcome", "Inventory constraint", "Known confounders", "Decision and next test"] },
    ],
  },
  {
    slug: "product-profitability",
    eyebrow: "Free template",
    title: "Shopify product profitability template after ad spend.",
    description: "A product profitability worksheet structure for evaluating Shopify product economics beside compatible mapped advertising spend.",
    summary: "Revenue is not product profitability. Track price, discounts, refunds, COGS, variable costs, and only the advertising spend that can be defensibly connected to the product.",
    points: [
      { title: "Start with Shopify", body: "Use observed store revenue, quantities, refunds, and product cost evidence as the commerce base." },
      { title: "Respect mapping", body: "Do not spread shared or ambiguous campaign spend across products simply to fill a spreadsheet." },
      { title: "Make unavailable a valid result", body: "If cost, currency, or mapping evidence is missing, mark the profitability view incomplete instead of fabricating precision." },
    ],
    sections: [
      { title: "Per-product fields", intro: "Use these columns for each product and period.", bullets: ["Product / variant", "Units sold", "Gross sales", "Discounts", "Refunds", "Net revenue", "COGS", "Payment/shipping/other variable costs", "Contribution before ads", "Exact compatible mapped ad spend", "Contribution after ads", "Inventory on hand", "Evidence limitation"] },
    ],
  },
  {
    slug: "ad-budget-allocation",
    eyebrow: "Free template",
    title: "Product-level ad budget allocation template.",
    description: "A decision template for allocating paid-media attention across Shopify products using economics, mapped spend, inventory, and current evidence.",
    summary: "Budget allocation should not be a ROAS leaderboard. Use product economics, mapping quality, inventory readiness, and the strength of the observed signal before choosing what to protect, test, or reduce.",
    points: [
      { title: "Protect", body: "Products with defensible economics, sufficient inventory, and stable paid support." },
      { title: "Test", body: "Products with attractive store economics or demand evidence but insufficient paid evidence." },
      { title: "Investigate before cutting", body: "Weak provider performance can be caused by mapping, creative, landing-page, stock, or measurement issues." },
    ],
    sections: [
      { title: "Allocation scorecard", intro: "Review each product with the same decision inputs.", bullets: ["Shopify contribution before ads", "Compatible mapped paid spend", "Contribution after ads when calculable", "Current inventory", "Observed recent velocity", "Creative coverage", "Mapping coverage", "Provider/account/currency scope", "Decision: protect / test / investigate / pause consideration"] },
    ],
  },
];

export const checklistPages: ResourcePage[] = [
  {
    slug: "shopify-pixel-setup",
    eyebrow: "Checklist",
    title: "Shopify first-party pixel setup checklist.",
    description: "A practical checklist for validating storefront event collection, consent boundaries, session linking, and purchase reconciliation on Shopify.",
    summary: "A pixel is useful only when its event semantics, consent behavior, and purchase linking are understood. Validate the pipeline before trusting funnel or attribution analysis.",
    points: [
      { title: "Validate events", body: "Confirm the expected storefront events fire once with the fields your analysis actually requires." },
      { title: "Validate consent", body: "Do not treat denied or unknown consent as permission to retain advertising identifiers." },
      { title: "Reconcile purchases", body: "Use Shopify orders as purchase truth rather than trusting a browser checkout event as revenue truth." },
    ],
    sections: [
      { title: "Installation", intro: "Confirm the technical surface first.", bullets: ["Pixel/application installed on the intended storefront", "Environment points to the intended Metrico store", "No duplicate install producing duplicate events", "Event endpoint reachable in production", "Consent state observable"] },
      { title: "Behavior validation", intro: "Run one clean test journey.", bullets: ["Session starts", "Product view observed", "Add to cart observed", "Checkout step observed", "Purchase is linked only after Shopify order evidence exists", "Landing/source parameters preserved only as permitted"] },
    ],
  },
  {
    slug: "meta-ads-audit",
    eyebrow: "Checklist",
    title: "Meta Ads + Shopify audit checklist.",
    description: "A compact audit checklist for Meta account scope, tracking, campaign structure, creative evidence, Shopify product economics, and stock pressure.",
    summary: "Use this before changing budgets from a dashboard headline. It forces the account, attribution, product, and inventory context into the same review.",
    points: [
      { title: "Measurement", body: "Check pixel/CAPI changes and attribution settings before comparing periods." },
      { title: "Structure", body: "Review campaign, ad-set, ad, and creative evidence without assuming each layer proves incremental revenue." },
      { title: "Store impact", body: "Validate the promoted products, Shopify outcomes, and inventory readiness." },
    ],
    sections: [
      { title: "Audit", intro: "Mark each item pass, investigate, or unavailable.", bullets: ["Correct ad account selected", "Currency matches the analysis", "Comparison period is valid", "Tracking changes documented", "Material campaigns reviewed", "Creative concentration reviewed", "Product mappings reviewed", "Shopify economics reviewed", "Low-stock pressure reviewed", "Decision queue documented"] },
    ],
  },
  {
    slug: "google-ads-shopify",
    eyebrow: "Checklist",
    title: "Google Ads + Shopify connection checklist.",
    description: "A Shopify-focused checklist for Google Ads account selection, currency, campaign structure, product mapping limits, conversion evidence, and server-side purchase configuration.",
    summary: "Google Search, Shopping, and Performance Max do not map to products in exactly the same way. Confirm what is actually available before creating product-level conclusions.",
    points: [
      { title: "Account scope", body: "Validate the operating customer account and any manager-account context." },
      { title: "Mapping limits", body: "Shopping/PMax spend without defensible product mappings should remain unmapped." },
      { title: "Conversion truth", body: "Keep Google-attributed conversions separate from Shopify order truth." },
    ],
    sections: [
      { title: "Connection", intro: "Verify configuration before analysis.", bullets: ["Google Ads OAuth grant active", "Correct customer selected", "Manager/login customer configured where needed", "Developer-token/API access ready", "Currency recorded", "Initial history synced", "Ongoing reconciliation healthy"] },
      { title: "Measurement", intro: "Validate conversion semantics.", bullets: ["Google conversion action identified", "Server-side destination configured if used", "gclid handling follows consent", "Shopify orders remain purchase truth", "No assumption that PMax spend has exact SKU mapping without evidence"] },
    ],
  },
  {
    slug: "tiktok-ads-shopify",
    eyebrow: "Checklist",
    title: "TikTok Ads + Shopify connection checklist.",
    description: "A Shopify-focused TikTok Ads checklist covering account scope, hierarchy, catalog/product evidence, Events API configuration, and provider capability limits.",
    summary: "Validate the TikTok evidence Metrico actually receives rather than assuming Meta-style creative or attribution parity.",
    points: [
      { title: "Connection", body: "Confirm the authorized advertiser and synchronization state." },
      { title: "Hierarchy", body: "Campaign/ad-group/ad evidence can be normalized while unsupported creative parity stays unavailable." },
      { title: "Events API", body: "If enabled, server-side purchases should be backed by linked Shopify orders and consented TikTok click identifiers." },
    ],
    sections: [
      { title: "Validation", intro: "Run through the provider boundary explicitly.", bullets: ["TikTok advertiser selected", "Currency recorded", "Hierarchy sync healthy", "Daily metrics present for expected dates", "Catalog/product mappings reviewed", "Unsupported creative parity clearly unavailable", "ttclid consent handling verified", "Events API destination tested if enabled"] },
    ],
  },
].filter((page) => launchFeatures.googleAds || page.slug !== "google-ads-shopify");

export const docsPages: ResourcePage[] = [
  {
    slug: "connect-shopify", eyebrow: "Documentation", title: "Connect Shopify to Metrico.", description: "How Metrico uses Shopify as commerce truth and what to validate after authorizing a store.", summary: "Shopify provides the product, order, inventory, location, refund, and commerce evidence that anchors Metrico's business-side analysis.", points: [
      { title: "Authorize the intended store", body: "Start the Shopify connection from the Metrico workspace that should own the data." },
      { title: "Import commerce history", body: "Catalog/inventory synchronization and order-history backfill populate different parts of the model." },
      { title: "Check freshness", body: "Use connection and data-quality surfaces to confirm the initial import and ongoing reconciliation are healthy." },
    ], sections: [{ title: "Connection flow", intro: "The exact Shopify-hosted screens can vary, but the validation sequence is stable.", bullets: ["Sign in to Metrico", "Start Shopify connection", "Authorize requested Shopify access", "Return to the intended Metrico store", "Run/observe initial sync", "Confirm products, orders, inventory, locations, and freshness"] }]
  },
  {
    slug: "connect-meta", eyebrow: "Documentation", title: "Connect Meta Ads to Metrico.", description: "Connect an authorized Meta advertising account and validate account-scoped paid-media evidence in Metrico.", summary: "Meta remains a provider-attributed evidence source. Metrico keeps the selected account, currency, hierarchy, and Shopify comparison context explicit.", points: [
      { title: "Authorize", body: "Use the Meta connection flow and select only the advertising account intended for this store." },
      { title: "Sync", body: "Metrico imports supported hierarchy, daily metrics, creative evidence, and mappings through the provider pipeline." },
      { title: "Verify", body: "Confirm account/currency/date scope before comparing provider outcomes with Shopify commerce." },
    ], sections: [{ title: "After connecting", intro: "Validate these items before using recommendations.", bullets: ["Expected ad account selected", "Currency correct", "Campaign hierarchy visible", "Recent metrics present", "Creative evidence present where supported", "Product mappings reviewed", "Freshness healthy"] }]
  },
  {
    slug: "connect-tiktok", eyebrow: "Documentation", title: "Connect TikTok Ads to Metrico.", description: "Connect TikTok Ads and understand the capability boundaries Metrico preserves across advertiser, campaign, ad-group, and ad evidence.", summary: "Metrico normalizes TikTok evidence where the provider supports a compatible concept and leaves unsupported parity unavailable.", points: [
      { title: "Authorize the advertiser", body: "Connect the TikTok advertising identity intended for the Shopify store." },
      { title: "Review capabilities", body: "Do not expect every Meta entity or creative field to exist on TikTok." },
      { title: "Validate freshness", body: "Check synchronized hierarchy and daily metrics before acting on cross-channel comparisons." },
    ], sections: [{ title: "Validation", intro: "Confirm the data boundary after connection.", bullets: ["Advertiser/account identity", "Currency", "Campaign/ad-group/ad hierarchy", "Recent daily metrics", "Catalog or product evidence where available", "Explicit unavailable states for unsupported parity"] }]
  },
  {
    slug: "connect-google-ads", eyebrow: "Documentation", title: "Connect Google Ads to Metrico.", description: "Connect a Google Ads customer account to Metrico and validate manager context, currency, history, and product-mapping boundaries.", summary: "Google Ads structures differ from paid social. Metrico normalizes safely comparable evidence without pretending Search, Shopping, Performance Max, and social ads are identical.", points: [
      { title: "Choose the customer", body: "Select the intended Google Ads customer and configure manager/login context when required." },
      { title: "Bootstrap history", body: "Initial historical synchronization can populate the canonical paid-media model before rolling refreshes take over." },
      { title: "Respect product mapping", body: "Product-level Google spend remains unavailable when the source cannot support a defensible mapping." },
    ], sections: [{ title: "Connection validation", intro: "Check configuration and evidence before comparing Google with other channels.", bullets: ["OAuth grant active", "Customer ID correct", "Login customer ID correct where required", "Developer-token/API mode ready", "Currency correct", "History present", "Rolling synchronization healthy"] }]
  },
  {
    slug: "product-ad-mapping", eyebrow: "Documentation", title: "How Product × Ads mapping works.", description: "Understand how Metrico connects paid-media entities to Shopify products and why ambiguous or shared spend remains separate.", summary: "Product-level ad intelligence is only defensible when the relationship between an ad and a Shopify product is supported by evidence. Metrico refuses to invent exact allocation for ambiguous exposure.", points: [
      { title: "Exact evidence", body: "Catalog/product identifiers, promoted objects, destination URLs, variant evidence, and confirmed mappings can support a direct relationship." },
      { title: "Shared evidence", body: "Ads that promote collections or multiple products are not silently allocated as exact SKU spend." },
      { title: "Merchant verification", body: "Mappings and limitations stay inspectable so a merchant can verify the premise before acting." },
    ], sections: [{ title: "Interpretation", intro: "Use the mapping state as part of the decision, not as invisible plumbing.", bullets: ["Exact mapping: product-level spend can be used when other inputs are compatible", "Shared mapping: exposure is known but exact product allocation is not", "Unmapped: do not manufacture product spend", "Currency/date/account scope must still be compatible"] }]
  },
  {
    slug: "stride-pixel", eyebrow: "Documentation", title: "Metrico Pixel: first-party storefront evidence.", description: "How Metrico Pixel observes Shopify sessions, funnels, product behavior, landing pages, and consented source identifiers.", summary: "Metrico Pixel is first-party observed behavior. It complements—but does not replace—Shopify order truth or provider-reported attribution.", points: [
      { title: "Observed sessions", body: "Session Explorer shows pseudonymous first-party journeys through the storefront." },
      { title: "Derived funnels", body: "Product view, cart, checkout, and linked-purchase stages are composed from observed events and Shopify-linked evidence." },
      { title: "Consent boundary", body: "Advertising click identifiers are only useful for server-side matching when the applicable consent permits their use." },
    ], sections: [{ title: "Evidence layers", intro: "Keep the three truths distinct.", bullets: ["Shopify: commerce/order truth", "Metrico Pixel: first-party observed behavior", "Ad provider: provider-attributed delivery/outcomes"] }]
  },
  {
    slug: "attribution", eyebrow: "Documentation", title: "How Metrico handles attribution.", description: "Understand provider attribution, first-party Metrico Pixel evidence, Shopify order truth, Attribution Paths, and the limits of causal interpretation.", summary: "Metrico does not solve attribution by declaring one source universally correct. It shows what each source observed and lets compatible evidence answer different questions.", points: [
      { title: "Provider attribution", body: "Meta, TikTok, and Google keep their own attribution semantics and reported outcomes." },
      { title: "First-party paths", body: "Metrico Pixel can provide observed source/session/journey evidence, with advanced paths reserved for Pro." },
      { title: "Shopify truth", body: "Linked Shopify orders own purchase value and commerce state; attribution evidence does not rewrite the order ledger." },
    ], sections: [{ title: "Questions each layer answers", intro: "Use the right source for the right question.", bullets: ["What did the ad platform attribute? → provider evidence", "What did the visitor do on the storefront? → Metrico Pixel", "What was actually ordered/refunded? → Shopify", "Which path was observed across sessions? → Pro Visitor Journeys / Attribution Paths"] }]
  },
  {
    slug: "recommendations", eyebrow: "Documentation", title: "How Metrico recommendations work.", description: "How deterministic Metrico findings combine commerce, paid-media, mapping, inventory, and storefront evidence into an investigation queue.", summary: "Recommendations are explainable decision support, not autonomous campaign changes. The merchant sees the values, thresholds, limitations, and next investigation needed to make the final call.", points: [
      { title: "Deterministic rules", body: "Recommendations use explicit calculations and thresholds rather than an opaque score shown to the merchant." },
      { title: "Evidence requirements", body: "A finding can remain unavailable when required commerce, mapping, currency, or paid-media evidence is missing." },
      { title: "Merchant control", body: "Metrico V1 does not execute the recommendation against advertising accounts." },
    ], sections: [{ title: "Plan limits", intro: "The recommendation surface scales with the current plan.", bullets: ["Essentials: up to 10 current recommendations", "Pro: up to 50 current recommendations", "MCP respects the same recommendation limit", "Historical/source evidence remains inspectable where the product exposes it"] }]
  },
  {
    slug: "data-freshness", eyebrow: "Documentation", title: "Data freshness and synchronization in Metrico.", description: "How to interpret Shopify, paid-media, Pixel, and derived-data freshness before acting on a dashboard or recommendation.", summary: "Freshness is part of the evidence. Metrico surfaces synchronization state so a merchant can tell the difference between a weak signal and a stale source.", points: [
      { title: "Shopify reconciliation", body: "Commerce/catalog/inventory changes are kept current through provider synchronization and webhook/reconciliation workflows." },
      { title: "Paid-media reconciliation", body: "Paid providers use bounded background synchronization rather than a dashboard request triggering unbounded API work." },
      { title: "Derived evidence", body: "Reports and recommendations depend on the freshness of the source facts they compose." },
    ], sections: [{ title: "Before acting", intro: "Check these when a number looks surprising.", bullets: ["Source last synchronized time", "Provider connection state", "Selected account/provider/currency", "Requested date range", "Order-history completeness", "Mapping availability", "Any explicit data-quality limitation"] }]
  },
].filter((page) => launchFeatures.googleAds || page.slug !== "connect-google-ads");

export const audiencePages: ResourcePage[] = [
  {
    slug: "shopify-brands", eyebrow: "For Shopify brands", title: "One decision layer for Shopify commerce and paid growth.", description: "Metrico for Shopify brands that want product, advertising, inventory, storefront, attribution, and recommendation evidence in one operating workspace.", summary: "Stop bouncing between store analytics and three ad managers to answer one product question. Metrico keeps the sources distinct while bringing the decision context together.", points: [
      { title: "Shopify-first", body: "Products, orders, refunds, inventory, locations, and product economics remain grounded in Shopify." },
      { title: "Paid-media context", body: "Connect supported Meta, TikTok, and Google evidence without silently blending attribution or currency." },
      { title: "Decision support", body: "Product × Ads, inventory-aware intelligence, Pixel behavior, and explainable recommendations focus the next investigation." },
    ], sections: [{ title: "Best fit", intro: "Metrico is strongest when these problems sound familiar.", bullets: ["You run paid acquisition for a Shopify store", "Your team is small enough that another analyst dashboard is not the answer", "You care which products deserve spend, not only which campaign has the best ROAS", "Inventory and profitability should constrain paid-growth decisions", "You want first-party behavior and server-side conversion infrastructure without losing source boundaries"] }]
  },
  {
    slug: "ecommerce-founders", eyebrow: "For founders", title: "Know what deserves your attention without becoming the analyst.", description: "Metrico for ecommerce founders who need a compact explanation of what changed across Shopify, paid media, products, inventory, and storefront behavior.", summary: "The founder problem is not a lack of dashboards. It is deciding which five things deserve investigation before another day of spend goes out the door.", points: [
      { title: "Business brief", body: "Start from the store and the material change instead of opening provider tables first." },
      { title: "Recommendation queue", body: "Use deterministic findings to prioritize product, campaign, creative, inventory, or data-quality questions." },
      { title: "Ask through MCP", body: "Read-only MCP can let a supported AI client reason over Metrico business knowledge without generic database or campaign-write access." },
    ], sections: [{ title: "Founder workflow", intro: "A useful daily loop is intentionally short.", bullets: ["Check what changed", "Open the highest-impact finding", "Verify the evidence and limitation", "Decide whether to protect, investigate, or test", "Leave execution under human control"] }]
  },
  {
    slug: "performance-marketers", eyebrow: "For performance marketers", title: "Campaign and creative evidence with the Shopify product context attached.", description: "Metrico for performance marketers who need campaign, ad, creative, Product × Ads, storefront, and inventory evidence without losing provider scope.", summary: "Provider dashboards explain delivery. Metrico adds the commerce, product, first-party behavior, mapping, and inventory context needed to decide what the delivery actually means for the store.", points: [
      { title: "Provider-neutral workspace", body: "Use common scope and hierarchy patterns while retaining Meta/TikTok/Google capability differences." },
      { title: "Creative to product", body: "Move from supported creative/ad evidence to the products and storefront behavior connected to the traffic." },
      { title: "No fake product ROAS", body: "Shared or ambiguous spend stays separate until a defensible mapping exists." },
    ], sections: [{ title: "Questions Metrico helps investigate", intro: "These are more useful than another blended dashboard.", bullets: ["Which products are absorbing paid spend?", "Is the winning campaign promoting a product we can actually keep in stock?", "Is a creative weakening or did the product/store context change?", "What did visitors do after the click?", "Which provider/account/currency/date scope produced the evidence?"] }]
  },
  {
    slug: "small-shopify-brands", eyebrow: "For small teams", title: "Serious paid-growth intelligence without enterprise analytics pricing.", description: "Metrico for small Shopify teams that need one-channel or multi-channel intelligence, first-party storefront evidence, and actionable product context without a data team.", summary: "Essentials is designed to be a complete product for a straightforward one-channel brand. Pro exists when the business becomes multi-channel and attribution/journey complexity genuinely increases.", points: [
      { title: `${STRIDE_PRICING.essentials} Essentials`, body: "One Shopify store, one supported paid channel, Pixel, Product × Ads, intelligence, server-side conversions for that channel, MCP, and 10 current recommendations." },
      { title: `${STRIDE_PRICING.pro} Pro`, body: "All supported paid channels, cross-channel intelligence, Visitor Journeys, advanced Attribution Paths, configured multi-channel server-side conversions, and 50 recommendations." },
      { title: "No enterprise maze", body: "The launch packaging is intentionally simple: an eligible Shopify-confirmed 14-day trial, then choose the complexity level that matches the brand." },
    ], sections: [{ title: "When Essentials is enough", intro: "You should not need Pro just to get a useful product.", bullets: ["One primary paid channel", "One Shopify store", "Need commerce + product + inventory analytics", "Need Metrico Pixel and Session Explorer", "Need Product × Ads and recommendations", "Need server-side purchase delivery for the selected channel"] }, { title: "When Pro becomes useful", intro: "Upgrade because the business is genuinely more complex.", bullets: ["Multiple paid channels", "Need cross-channel investigation", "Need multi-session Visitor Journeys", "Need advanced Attribution Paths", "Need server-side purchase delivery to multiple configured channels", "Need a larger active recommendation queue"] }]
  },
];

export function findResource(pages: ResourcePage[], slug: string) {
  return pages.find((page) => page.slug === slug);
}
