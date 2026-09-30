import type { CommercialPage } from "./types";

export const integrationPages: CommercialPage[] = [
  {
    path: "integrations/shopify",
    eyebrow: "Integration · Shopify",
    title: "Shopify Analytics & Advertising Intelligence Integration",
    description: "Connect Shopify commerce data to Stride so products, orders, inventory, customers, and storefront behavior can be analyzed beside paid-media evidence.",
    h1: "Shopify is the commerce truth underneath Stride's paid-growth decisions.",
    lead: "Stride uses authorized Shopify data to understand what the store actually sells, how products and inventory change, and how commerce outcomes relate to advertising evidence. Shopify remains the source for store facts; Stride adds the investigation layer across those facts and connected paid media.",
    keywords: ["Shopify analytics integration", "Shopify advertising analytics", "Shopify commerce intelligence", "Shopify product ad analytics"],
    highlights: ["Products, variants, orders and refunds", "Inventory and location context", "Storefront behavior when Pixel is enabled", "Commerce facts beside paid-media evidence"],
    sections: [
      { heading: "Build advertising decisions on store reality.", paragraphs: ["Ad platforms can report attributed conversions, but Shopify holds the merchant's commerce records. Stride keeps that distinction explicit so a paid-media view can be checked against the products, orders, refunds, and inventory the business actually manages.", "This is especially important for Product × Ads and inventory-aware decisions, where campaign totals alone cannot answer whether the promoted item is healthy for the business."], bullets: ["Product and variant identities", "Order and revenue history", "Refund context", "Inventory and locations where tracked", "Synchronization status and data freshness"] },
      { heading: "Use Shopify as an identity layer for products.", paragraphs: ["Advertising providers identify catalog items, landing pages, ads, and assets in different ways. Shopify's product and variant model gives Stride a stable commerce-side identity that product mappings can reference.", "When the evidence does not support a reliable relationship, the mapping can remain unknown instead of being forced." ] },
      { heading: "Keep permission boundaries visible.", paragraphs: ["Stride should request only the Shopify access needed by enabled features. Read operations, Pixel capabilities, and any explicit merchant-authorized write feature have different scopes and should remain visible during authorization and integration health review." ] },
    ],
    faqs: [
      { question: "What Shopify data does Stride use?", answer: "Enabled features can use products, variants, orders, refunds, inventory, locations, synchronization state, and first-party storefront events when Stride Pixel is enabled. Exact access is determined by the scopes granted to the active app version." },
      { question: "Does Stride change products in Shopify?", answer: "Most intelligence features are analytical. If a Shopify write feature is exposed, such as an explicitly initiated collection action, it must be tied to the permission granted and the merchant action that requested it." },
      { question: "Is Shopify revenue the same as ad-platform attributed revenue?", answer: "No. Shopify commerce records and provider-attributed advertising outcomes answer different questions and can differ because attribution methods, windows, refunds, and timing differ." },
    ],
    related: [
      { href: "/product/product-ad-intelligence", label: "Product × Ads", description: "See how Shopify product identity connects to advertising entities." },
      { href: "/product/inventory-ad-intelligence", label: "Inventory × Ads", description: "Use Shopify inventory context in paid-media decisions." },
      { href: "/integrations/meta-ads", label: "Meta Ads", description: "Add account, campaign, ad, and creative evidence beside Shopify." },
    ],
  },
  {
    path: "integrations/meta-ads",
    eyebrow: "Integration · Meta Ads",
    title: "Meta Ads Analytics for Shopify",
    description: "Connect an authorized Meta advertising account to Stride for campaign, ad-set, ad, creative, spend, and performance analysis beside Shopify data.",
    h1: "Put Meta Ads evidence next to the Shopify business it is trying to grow.",
    lead: "Stride connects authorized Meta advertising accounts and keeps account scope attached to campaign, ad-set, ad, creative, and metric data. The Meta view remains provider-attributed evidence; Shopify remains the commerce-side truth.",
    keywords: ["Meta Ads Shopify analytics", "Facebook Ads Shopify analytics", "Meta campaign analytics Shopify", "Shopify Facebook ads reporting"],
    highlights: ["Authorized ad-account selection", "Campaign → ad set → ad hierarchy", "Creative and daily performance evidence", "Shopify and Product × Ads context"],
    sections: [
      { heading: "Respect the selected advertising account everywhere.", paragraphs: ["Many businesses can access more than one Meta ad account. Stride validates the selected account and scopes downstream analytics, caches, mappings, and reporting to the authorized account instead of accepting an arbitrary account identifier from the browser.", "That keeps cross-account data from being blended into a merchant view by accident."], bullets: ["Account-aware campaign reads", "Account-scoped report and dashboard data", "Account-scoped Product × Ads evidence", "Authorization checks before provider narrowing"] },
      { heading: "Keep Meta attribution labeled as Meta attribution.", paragraphs: ["Meta-reported conversions and revenue are useful evidence, but they reflect Meta's attribution system. Stride does not silently rename those values as Shopify orders or first-party causal truth.", "The useful comparison is to view provider evidence beside Shopify and first-party observations and investigate why they agree or diverge." ] },
      { heading: "Move from campaign to creative and product context.", paragraphs: ["Meta data becomes more useful when a merchant can drill through the hierarchy and then inspect the Shopify products or storefront behavior around an ad. Stride's normalized advertising model is designed for that investigation instead of a one-screen account summary." ] },
    ],
    faqs: [
      { question: "What permission does Stride need from Meta?", answer: "The current integration is designed around read access to authorized advertising data. Exact permissions are controlled by the active Meta app configuration and are shown during authorization." },
      { question: "Can I choose which Meta ad account Stride analyzes?", answer: "Yes. Stride's account model supports selecting an authorized advertising account and keeps the selected account attached to downstream reads and caches." },
      { question: "Does Stride's Meta data equal Shopify revenue?", answer: "No. Meta-attributed results and Shopify commerce records use different measurement systems. Stride keeps source identity visible rather than forcing them into false equality." },
    ],
    related: [
      { href: "/product/campaign-intelligence", label: "Campaign intelligence", description: "Investigate the hierarchy underneath Meta campaign movement." },
      { href: "/product/creative-intelligence", label: "Creative intelligence", description: "Analyze the creative and ad evidence inside campaign performance." },
      { href: "/integrations/shopify", label: "Shopify", description: "Add the commerce-side product, order, and inventory context." },
    ],
  },
  {
    path: "integrations/google-ads",
    eyebrow: "Integration · Google Ads",
    title: "Google Ads Analytics for Shopify",
    description: "Connect Google Ads to Stride's provider-neutral advertising model so Shopify brands can analyze supported account, campaign, group, ad, and performance data beside commerce evidence.",
    h1: "Bring Google Ads into the same commerce decision layer without erasing what makes its data different.",
    lead: "Stride's Google Ads integration uses a separate advertising authorization flow and provider-neutral storage for shared advertising entities. Google-specific availability still depends on an approved production setup, developer-token access, account permissions, and the metrics exposed by the active API version.",
    keywords: ["Google Ads Shopify analytics", "Shopify Google Ads reporting", "Google Ads ecommerce analytics", "Google Ads product performance Shopify"],
    highlights: ["Separate Google Ads OAuth boundary", "Provider-neutral campaign hierarchy", "Account-aware performance analysis", "Shopify context beside Google metrics"],
    sections: [
      { heading: "Normalize the hierarchy, not the meaning of every metric.", paragraphs: ["Google Ads, Meta, and TikTok all have campaigns and lower-level advertising entities, but objectives, group concepts, conversion models, and asset structures differ. Stride uses common entities where that helps navigation while retaining provider identity for interpretation.", "That makes cross-channel investigation possible without pretending a Google conversion and a Meta conversion were measured identically."], bullets: ["AdvertisingAccount", "AdvertisingCampaign", "AdvertisingGroup", "AdvertisingAd and creative relationships", "Provider-tagged daily metrics"] },
      { heading: "Keep Google advertising authorization separate from normal sign-in.", paragraphs: ["Signing in to Stride with Google is not the same as authorizing Google Ads. The advertising connector has its own OAuth client, scopes, callback, and provider credentials so account authentication does not silently grant advertising access." ] },
      { heading: "Treat production readiness as configuration, not marketing copy.", paragraphs: ["A deployment needs the required Google Ads developer token, OAuth credentials, authorized accounts, and active integration status before Google evidence should appear as available. The UI should fail closed when the provider is not configured instead of fabricating demo data as merchant truth." ] },
    ],
    faqs: [
      { question: "Is Google login enough to connect Google Ads?", answer: "No. Stride account login and Google Ads authorization are separate flows with different scopes and credentials." },
      { question: "Can Google Ads be compared with Meta Ads in Stride?", answer: "Shared operational metrics can be viewed in a provider-neutral model where they are genuinely comparable, while provider-specific attribution and conversion semantics remain labeled by source." },
      { question: "Why might Google Ads be unavailable in a deployment?", answer: "Production access depends on Google Ads developer-token approval, OAuth configuration, account permissions, API availability, and the integration being enabled for that environment." },
    ],
    related: [
      { href: "/use-cases/multi-channel-ad-analytics", label: "Multi-channel analytics", description: "See how Stride approaches cross-provider comparison without flattening semantics." },
      { href: "/integrations/shopify", label: "Shopify", description: "Anchor Google advertising evidence to commerce outcomes." },
      { href: "/integrations/meta-ads", label: "Meta Ads", description: "Compare the provider model with another supported paid-media source." },
    ],
  },
  {
    path: "integrations/tiktok-ads",
    eyebrow: "Integration · TikTok Ads",
    title: "TikTok Ads Analytics for Shopify",
    description: "Bring authorized TikTok Ads data into Stride's provider-neutral advertising model when the TikTok connector is enabled for the production deployment.",
    h1: "Analyze TikTok Ads beside Shopify without pretending the connector exists when it is not enabled.",
    lead: "Stride's advertising core is designed to support TikTok account, campaign, ad-group, ad, creative, and performance data. Production availability depends on the TikTok app, scopes, provider approval, webhook or API configuration, and the connector being enabled in the active environment.",
    keywords: ["TikTok Ads Shopify analytics", "Shopify TikTok ads reporting", "TikTok ecommerce analytics", "TikTok creative analytics Shopify"],
    highlights: ["Provider-neutral advertising entities", "TikTok-specific account authorization", "Creative and campaign analysis when enabled", "Explicit unavailable state when not configured"],
    sections: [
      { heading: "TikTok fits the shared model, but it stays TikTok.", paragraphs: ["A provider-neutral core lets Stride reuse campaign, group, ad, creative, product-mapping, and daily-metric infrastructure instead of building an isolated database for every channel.", "Provider identity still stays attached to every record so TikTok objectives, creative fields, conversion definitions, and API behavior can be handled correctly."], bullets: ["Shared advertising account and campaign model", "AD_GROUP semantics retained through group kind", "Provider-tagged creative and metric records", "Provider-specific adapter for API behavior"] },
      { heading: "Availability must be truthful.", paragraphs: ["The codebase can support a provider before a particular deployment has production credentials. Stride should show TikTok as unavailable or setup-required when scopes or provider configuration are missing, rather than falling back to sample values that look like merchant data." ] },
      { heading: "Creative context is especially useful for TikTok.", paragraphs: ["Short-form creative performance can change quickly, which makes entity-level movement, spend concentration, and product relationships useful investigation paths. Stride can surface those observations when the connector provides the required creative and metric evidence." ] },
    ],
    faqs: [
      { question: "Is TikTok Ads always enabled in Stride?", answer: "No. TikTok availability depends on the production environment having an approved and configured provider app, the required scopes, and an enabled connector." },
      { question: "Does Stride need a separate TikTok schema?", answer: "Stride uses a provider-neutral advertising core for common entities and metrics, with a TikTok adapter for provider-specific API and field behavior." },
      { question: "Can TikTok creative performance be connected to Shopify products?", answer: "Yes where product-mapping evidence exists. Multi-product, brand, or ambiguous ads should remain unmapped or partially mapped rather than being forced to one product." },
    ],
    related: [
      { href: "/product/creative-intelligence", label: "Creative intelligence", description: "Investigate TikTok creative movement in the broader advertising hierarchy." },
      { href: "/use-cases/multi-channel-ad-analytics", label: "Multi-channel analytics", description: "Compare supported providers while preserving their source semantics." },
      { href: "/integrations/shopify", label: "Shopify", description: "Connect TikTok evidence to store products and outcomes." },
    ],
  },
];
