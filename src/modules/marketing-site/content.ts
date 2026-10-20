import { launchFeatures } from "@/shared/config/features";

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
    slug: "ad-intelligence",
    eyebrow: "Advertising intelligence",
    title: "Understand paid growth beside what is happening in your Shopify store.",
    description: "Review supported Meta and TikTok Ads performance beside Shopify commerce context.",
    summary: "Metrico brings store and advertising performance into one review so merchants can move from a campaign result to the product and business context behind it.",
    points: [
      { title: "See paid performance", body: "Review supported spend, delivery, attributed outcomes, and efficiency metrics from the advertising accounts you connect." },
      { title: "Keep Shopify in view", body: "Compare advertising performance with the product, order, and inventory context available from your store." },
      { title: "Know what to review next", body: "Use Metrico recommendations to prioritize products and campaigns that deserve a closer look." },
    ],
  },
  {
    slug: "campaign-intelligence",
    eyebrow: "Campaign intelligence",
    title: "See which campaigns deserve attention next.",
    description: "Campaign analysis for Shopify brands using supported advertising channels.",
    summary: "Review campaign performance and open the campaigns where spend, delivery, or results changed enough to warrant investigation.",
    points: [
      { title: "Campaign-level review", body: "Compare supported campaign metrics across the advertising accounts you authorize." },
      { title: "Useful context", body: "Move from campaign results into related ads, creatives, products, and Shopify performance where supported." },
      { title: "Focused recommendations", body: "Metrico highlights conditions worth reviewing without automatically changing campaign settings." },
    ],
  },
  {
    slug: "creative-intelligence",
    eyebrow: "Creative intelligence",
    title: "Find the creatives earning another look.",
    description: "Review supported creative and asset performance from connected advertising channels beside Shopify context.",
    summary: "Metrico helps merchants see what is holding, what may be weakening, and which creatives need more data before they are judged.",
    points: [
      { title: "Creative performance", body: "Inspect the creative or asset metrics each supported provider makes available." },
      { title: "Changes over time", body: "Look for delivery and engagement changes instead of reacting to one isolated day." },
      { title: "Connect to products", body: "Where a usable relationship exists, move from a creative to the Shopify products it promotes." },
    ],
  },
  {
    slug: "product-ad-intelligence",
    eyebrow: "Product × Ads",
    title: "See paid-media performance at the product level.",
    description: "Connect supported advertising activity with Shopify products where Metrico has a usable mapping.",
    summary: "Review product sales, mapped advertising activity, and inventory context together so promotion decisions stay connected to what the product is actually doing in the store.",
    points: [
      { title: "Product and ad context", body: "See mapped paid-media activity beside Shopify product performance where the relationship is available." },
      { title: "Store economics", body: "Keep revenue, orders, costs, and inventory context grounded in Shopify data." },
      { title: "Review mismatches", body: "Spot products receiving meaningful ad support without the store result you expected, or strong products that may deserve a test." },
    ],
  },
  {
    slug: "inventory-ad-intelligence",
    eyebrow: "Inventory-aware advertising",
    title: "Review promotion decisions with inventory in view.",
    description: "Bring Shopify inventory context into paid-media reviews when the required store data is available.",
    summary: "A campaign can look healthy while the product it sells is becoming difficult to fulfill. Metrico can put stock context beside advertising performance so merchants can review both together.",
    points: [
      { title: "Low-stock pressure", body: "See products where paid demand and available stock may be moving in conflicting directions." },
      { title: "Inventory context", body: "Use available Shopify inventory and sales context without treating missing information as a real zero." },
      { title: "Review before scaling", body: "Check whether the product can support more promotion before making the next campaign decision." },
    ],
  },
  {
    slug: "stride-pixel",
    eyebrow: "Metrico Pixel",
    title: "See what visitors do after they reach your storefront.",
    description: "Metrico Pixel supports first-party session, funnel, product, collection, landing-page, and linked-purchase analysis.",
    summary: "Use first-party storefront behavior to understand product views, carts, checkout steps, landing pages, and linked purchases alongside your other Metrico views.",
    points: [
      { title: "Session Explorer", body: "Inspect supported pseudonymous storefront sessions and the events Metrico observed during them." },
      { title: "Funnels and pages", body: "Review cart and checkout drop-off, product behavior, collections, and landing-page performance." },
      { title: "Deeper journeys on Pro", body: "Pro adds multi-session Visitor Journeys and advanced Attribution Paths for deeper source-to-purchase review." },
    ],
    faqs: [
      { question: "Does Metrico Pixel replace Shopify orders?", answer: "No. Shopify remains the source for store orders and purchase values used by Metrico." },
      { question: "Does a storefront path prove an ad caused the purchase?", answer: "No. A recorded path shows observed behavior. Measuring causal lift requires a different experimental approach." },
    ],
  },
  {
    slug: "server-side-conversions",
    eyebrow: "Server-side conversions",
    title: "Send eligible Shopify-backed purchases to configured ad platforms.",
    description: "Metrico can deliver eligible purchase events to configured Meta and TikTok destinations where supported.",
    summary: "Metrico uses linked Shopify orders for eligible purchase delivery and can use permitted provider identifiers from the associated storefront session when configured.",
    points: [
      { title: "Shopify-backed purchase values", body: "Eligible purchase value, currency, time, and order identity come from the Shopify order used by Metrico." },
      { title: "Consent-aware matching", body: "Supported provider identifiers are only used when the applicable storefront consent allows their use." },
      { title: "Plan-aware destinations", body: "Essentials follows its selected supported paid channel. Pro can use configured supported destinations across its allowed channels." },
    ],
    faqs: [
      { question: "Which destinations can Metrico support?", answer: "The current product includes configured Meta Conversions API and TikTok Events API purchase delivery paths where available." },
      { question: "Does this guarantee deduplication with every other tracking integration?", answer: "No. Deduplication with unrelated third-party integrations depends on how those integrations and the destination platform identify the same event." },
    ],
  },
  {
    slug: "mcp-advisor",
    eyebrow: "Read-only MCP",
    title: "Use Metrico from a supported AI client.",
    description: "Metrico's read-only MCP access lets supported AI clients query plan-authorized Metrico business views.",
    summary: "Use a supported AI client as another way to ask questions about your Metrico data while store membership, subscription access, privacy rules, and read-only limits remain enforced.",
    points: [
      { title: "Uses Metrico views", body: "MCP reads the same bounded business information Metrico exposes rather than providing arbitrary database access." },
      { title: "Read-only", body: "The current MCP surface does not change campaigns, inventory settings, integrations, billing, or recommendation state." },
      { title: "Permission-aware", body: "Available providers and advanced views still follow the store and plan permissions attached to the authorized session." },
    ],
    faqs: [
      { question: "Can an MCP client change my campaigns?", answer: "No. The current Metrico MCP surface is read-only." },
      { question: "Can MCP query arbitrary customer records or database rows?", answer: "No. It exposes bounded Metrico business views rather than generic database access." },
    ],
  },
];

export const integrationPages: MarketingPage[] = [
  {
    slug: "shopify",
    eyebrow: "Shopify integration",
    title: "Keep store performance at the center of your ad review.",
    description: "Connect Shopify product, order, inventory, and storefront context to Metrico.",
    summary: "Metrico uses Shopify store data to give advertising results the product and commerce context merchants need to interpret them.",
    points: [
      { title: "Products and orders", body: "Review advertising performance beside what products sold and what orders were recorded in Shopify." },
      { title: "Inventory context", body: "Use available stock context when reviewing promotion decisions." },
      { title: "Storefront behavior", body: "When Metrico Pixel is enabled, supported session and funnel views add first-party storefront context." },
    ],
  },
  {
    slug: "meta-ads",
    eyebrow: "Meta Ads integration",
    title: "Review Meta Ads beside Shopify performance.",
    description: "Connect supported Meta Ads accounts, campaigns, ad sets, ads, creatives, and performance metrics to Metrico.",
    summary: "Use Metrico to review supported Meta advertising performance alongside Shopify product and commerce context.",
    points: [
      { title: "Choose the account", body: "Connect and select the authorized Meta advertising account you want to review." },
      { title: "Campaign to creative", body: "Move through supported campaign, ad-set, ad, and creative views without leaving the Metrico workflow." },
      { title: "Product × Ads", body: "Where supported mappings are available, connect Meta activity with the Shopify products being promoted." },
    ],
  },
  {
    slug: "tiktok-ads",
    eyebrow: "TikTok Ads integration",
    title: "Bring TikTok Ads into your Shopify performance review.",
    description: "Connect supported TikTok Ads campaign, ad-group, ad, catalog, and performance data to Metrico.",
    summary: "Review TikTok performance in Metrico while keeping channel-specific capabilities clear when TikTok does not expose the same data as another platform.",
    points: [
      { title: "Supported campaign views", body: "Review available TikTok campaign, ad-group, ad, and performance information." },
      { title: "Channel-specific limits", body: "Metrico only shows TikTok capabilities the current integration actually supports." },
      { title: "Shopify context", body: "Review TikTok activity beside relevant product, order, and inventory context from Shopify." },
    ],
  },
  {
    slug: "google-ads",
    eyebrow: "Google Ads integration",
    title: "Review Google Ads beside Shopify commerce performance.",
    description: "Connect supported Google Ads account, campaign, group, asset, and performance data to Metrico.",
    summary: "Use Google Ads performance in the same Metrico workflow while keeping Search, Shopping, Performance Max, and other channel-specific structures clear where they differ.",
    points: [
      { title: "Supported Google views", body: "Review available account, campaign, group, asset, and daily performance information." },
      { title: "Product mapping limits", body: "Product-level analysis is only shown where Metrico has a usable relationship between the ad activity and Shopify products." },
      { title: "Shopify context", body: "Compare Google advertising activity with the relevant store-side product and commerce context." },
    ],
  },
  {
    slug: "meta-capi",
    eyebrow: "Meta Conversions API",
    title: "Send eligible Shopify-backed purchases to Meta server-side.",
    description: "Configure server-side purchase delivery to a supported Meta destination.",
    summary: "Metrico can use eligible linked Shopify orders and permitted Meta identifiers for configured server-side purchase delivery.",
    points: [
      { title: "Shopify order values", body: "Eligible purchase value and order details come from the Shopify order used by Metrico." },
      { title: "Consent-aware identifiers", body: "Supported Meta click identifiers are used only when the applicable storefront consent permits it." },
      { title: "Configured destination", body: "Delivery requires a supported Meta destination to be configured for the store." },
    ],
  },
  {
    slug: "tiktok-events-api",
    eyebrow: "TikTok Events API",
    title: "Send eligible Shopify-backed purchases to TikTok server-side.",
    description: "Configure server-side purchase delivery to a supported TikTok destination.",
    summary: "Metrico can queue eligible linked Shopify purchases to a configured TikTok destination using permitted TikTok identifiers where available.",
    points: [
      { title: "Shopify order values", body: "Eligible purchase fields come from the linked Shopify order." },
      { title: "Consent-aware identifiers", body: "Supported TikTok click identifiers are used only when permitted by the applicable storefront consent." },
      { title: "Delivery status", body: "Configured destination and delivery status remain available for operational review." },
    ],
  },
  {
    slug: "google-data-manager",
    eyebrow: "Google server-side conversions",
    title: "Send eligible Shopify-backed purchases to Google Ads server-side.",
    description: "Configure supported Google Ads server-side purchase delivery through Metrico.",
    summary: "Metrico can use the authorized Google Ads connection, configured conversion action, linked Shopify order, and permitted Google click identifiers for supported delivery.",
    points: [
      { title: "Conversion action", body: "Choose the supported Google conversion action and account context for the destination." },
      { title: "Consent-aware identifiers", body: "Supported Google click identifiers are used only when permitted by the applicable storefront consent." },
      { title: "Configured delivery", body: "Server-side delivery is only available after the required Google destination settings are configured." },
    ],
  },
].filter((page) => launchFeatures.googleAds || !["google-ads", "google-data-manager"].includes(page.slug));

export const useCasePages: MarketingPage[] = [
  {
    slug: "reduce-wasted-ad-spend",
    eyebrow: "Use case",
    title: "Find ad spend that deserves a closer look.",
    description: "Review paid-media performance beside Shopify product and commerce context.",
    summary: "Metrico helps merchants prioritize weak or conflicting signals without claiming every flagged dollar is automatically wasted.",
    points: [
      { title: "Look beyond one metric", body: "Review paid-media results together with the Shopify product and commercial context available for the same period." },
      { title: "Find mismatches", body: "Spot campaigns or products where spend and store performance are moving in different directions." },
      { title: "Review before changing", body: "Use the finding as a starting point for a merchant decision rather than an automatic budget change." },
    ],
  },
  {
    slug: "find-winning-products",
    eyebrow: "Use case",
    title: "Find products with stronger commercial signals.",
    description: "Compare Shopify product performance with supported paid-media activity and inventory context.",
    summary: "A strong product is more than high revenue. Metrico helps merchants review sales, paid support, and operational readiness together.",
    points: [
      { title: "Product performance", body: "Start with Shopify product sales and available economics." },
      { title: "Paid support", body: "See mapped paid activity where Metrico can connect it to the product." },
      { title: "Inventory readiness", body: "Check stock context before deciding a strong product should receive more promotion." },
    ],
  },
  {
    slug: "find-winning-creatives",
    eyebrow: "Use case",
    title: "Find creatives worth another test.",
    description: "Use supported creative performance and Shopify context to prioritize what to review next.",
    summary: "Metrico helps merchants review creative performance without treating a creative metric alone as proof of store profitability.",
    points: [
      { title: "Creative performance", body: "Review the supported impressions, clicks, spend, outcomes, and efficiency metrics the connected provider supplies." },
      { title: "Changes over time", body: "Look for sustained performance or deterioration instead of reacting to one isolated daily movement." },
      { title: "Product context", body: "Where supported, connect a creative back to the Shopify products it promotes." },
    ],
  },
  {
    slug: "inventory-aware-ad-spend",
    eyebrow: "Use case",
    title: "Make ad-spend decisions with inventory in view.",
    description: "Connect Shopify stock context with paid-media activity so promotion and availability are reviewed together.",
    summary: "Metrico can surface low-stock pressure and other inventory context when the required Shopify data is available.",
    points: [
      { title: "Low-stock products", body: "See products receiving paid attention while available stock is becoming constrained." },
      { title: "Demand context", body: "Review available product sales and inventory context without turning missing information into a real zero." },
      { title: "Prioritize the review", body: "Use the combined view to decide whether promotion, merchandising, or inventory deserves attention first." },
    ],
  },
  {
    slug: "shopify-product-profitability",
    eyebrow: "Use case",
    title: "Review product economics with advertising context.",
    description: "Use Shopify product economics with compatible mapped paid spend where the required data is available.",
    summary: "Metrico can help merchants review product contribution after ads when the store and advertising inputs needed for that calculation are available and compatible.",
    points: [
      { title: "Commerce economics", body: "Use available Shopify revenue, cost, and contribution information." },
      { title: "Mapped paid spend", body: "Apply advertising spend to a product only where Metrico has a usable product relationship and compatible currency context." },
      { title: "Unavailable stays unavailable", body: "When a required input is missing, the product does not present an invented profitability number." },
    ],
  },
  {
    slug: "multi-channel-ad-analytics",
    eyebrow: "Use case",
    title: "Review Meta and TikTok Ads beside Shopify commerce in one Metrico workflow.",
    description: "Multi-channel paid-media analysis for Shopify brands using supported connected providers.",
    summary: "Move across supported advertising channels without pretending they all expose identical structures or metrics.",
    points: [
      { title: "One place to review", body: "Move between supported providers, accounts, campaigns, and lower-level advertising views in Metrico." },
      { title: "Channel context", body: "Keep the selected provider, account, date range, and currency visible while you work." },
      { title: "Shopify beside ads", body: "Use store-side product and commerce performance alongside the advertising views that support the decision." },
    ],
  },
  {
    slug: "shopify-ad-reporting",
    eyebrow: "Use case",
    title: "Build paid-growth reporting around the store, not only the ad account.",
    description: "Review supported paid-media performance beside Shopify products, orders, inventory, and storefront behavior.",
    summary: "Metrico helps merchants move from an advertising result into the Shopify context needed to interpret it.",
    points: [
      { title: "Commerce plus ads", body: "See Shopify performance beside supported advertising metrics in the same product." },
      { title: "Drill into the detail", body: "Move from overview views into campaigns, ads, creatives, products, and Product × Ads where supported." },
      { title: "Recommendations", body: "Keep the next review item close to the performance view rather than rebuilding the same context in a spreadsheet." },
    ],
  },
  {
    slug: "first-party-storefront-intelligence",
    eyebrow: "Use case",
    title: "See the storefront journey behind paid growth.",
    description: "Use Metrico Pixel to review supported Shopify sessions, funnels, product behavior, landing pages, and linked purchases.",
    summary: "First-party storefront behavior helps merchants understand what visitors did after arriving on the store.",
    points: [
      { title: "Sessions", body: "Review supported pseudonymous storefront sessions recorded by Metrico Pixel." },
      { title: "Journey stages", body: "Inspect product views, add-to-cart, checkout, and linked-purchase behavior where observed." },
      { title: "Paid context", body: "Use available source and advertising context alongside the recorded storefront journey." },
    ],
  },
];

const comparisonTargets = [
  ["stride-vs-triple-whale", "Triple Whale"],
  ["stride-vs-polar-analytics", "Polar Analytics"],
  ["stride-vs-northbeam", "Northbeam"],
  ["stride-vs-lifetimely", "Lifetimely"],
  ["stride-vs-trueprofit", "TrueProfit"],
  ["stride-vs-lebesgue", "Lebesgue"],
] as const;

export const comparisonPages: MarketingPage[] = comparisonTargets.map(([slug, competitor]) => ({
  slug,
  eyebrow: "Comparison",
  title: `Metrico vs ${competitor}: compare the workflow that fits your Shopify team.`,
  description: `A practical framework for comparing Metrico and ${competitor} without assuming two analytics products solve the same job.`,
  summary: `Product scope, supported channels, pricing, attribution methods, integrations, and merchant workflow can change over time. Verify ${competitor}'s current product directly before making a purchasing decision.`,
  points: [
    { title: "Start with your question", body: "Decide whether your priority is product-level ad review, creative and campaign analysis, attribution, profitability, reporting, or another workflow." },
    { title: "Verify current capabilities", body: `Check ${competitor}'s current documentation and pricing alongside Metrico's current supported features rather than relying on an outdated feature table.` },
    { title: "Test the workflow", body: "Compare how quickly each product gets your team from a real store or campaign question to a reviewable answer." },
  ],
}));

export const alternativePages: MarketingPage[] = ["triple-whale", "polar-analytics", "northbeam", "lifetimely"].map((slug) => {
  const competitor = slug.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
  return {
    slug,
    eyebrow: "Alternative",
    title: `Looking for a ${competitor} alternative? Compare the job you need done.`,
    description: `A neutral checklist for evaluating Metrico as an alternative to ${competitor} for a Shopify team.`,
    summary: `The right fit depends on the current capabilities you need. Verify ${competitor}'s latest product, integrations, and pricing directly, then compare them with Metrico's Shopify, advertising, Product × Ads, storefront, and recommendation workflows.`,
    points: [
      { title: "Commerce and paid media", body: "Decide how important it is to review Shopify product and inventory context beside supported advertising channels." },
      { title: "Team workflow", body: "Compare the views your team will actually use: campaigns, supported creatives, Product × Ads, storefront behavior, recommendations, reporting, or attribution." },
      { title: "Current terms", body: `Confirm ${competitor}'s latest pricing and feature availability from its own current materials before you decide.` },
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
