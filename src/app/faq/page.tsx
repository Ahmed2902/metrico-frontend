import { STRIDE_PRICING } from "@/shared/config/pricing";
import type { MarketingPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Stride FAQ",
  description: "Answers about Stride's Shopify data, advertising integrations, Product × Ads, first-party Pixel evidence, recommendations, pricing, security, and merchant control.",
  path: "/faq",
  keywords: ["Stride FAQ", "Shopify advertising analytics FAQ", "Shopify analytics questions"],
});

const faqPage: MarketingPage = {
  slug: "faq",
  eyebrow: "Frequently asked questions",
  title: "Know what Stride measures, what it does not claim, and where you stay in control.",
  description: "Stride product and data FAQ.",
  summary: "Stride handles Shopify commerce and paid-media evidence, so the boundaries matter. These answers explain the product model before a merchant connects data or acts on a recommendation.",
  points: [
    { title: "Source-aware by design", body: "Shopify commerce facts, provider-attributed advertising outcomes, first-party storefront observations, and Stride-derived mappings remain distinguishable." },
    { title: "Unknown can stay unknown", body: "Missing provider evidence, incomplete inventory history, ambiguous mappings, or incompatible currencies should produce an unavailable state rather than a fabricated zero." },
    { title: "Merchant-controlled actions", body: "Stride's intelligence surfaces evidence and recommendations. It does not silently change budgets or provider settings." },
  ],
  faqs: [
    { question: "What does Stride do?", answer: "Stride connects Shopify commerce truth with supported paid-media evidence so merchants can investigate products, campaigns, creatives, inventory pressure, reporting, and reviewable recommendations in one operating model." },
    { question: "Does Stride replace Shopify Analytics?", answer: "No. Shopify remains the commerce source. Stride adds a decision layer that connects store-side evidence with supported paid-media sources." },
    { question: "Does Stride replace Meta Ads Manager, Google Ads, or TikTok Ads?", answer: "No. Provider tools remain the source for provider-specific campaign management and attribution. Stride makes their evidence easier to investigate beside Shopify." },
    { question: "Which advertising providers can Stride support?", answer: "The provider-neutral advertising core is designed for Meta, Google Ads, TikTok Ads, and future providers. Actual production availability depends on connector configuration, provider approval, and merchant authorization." },
    { question: "What is Product × Ads?", answer: "It is the Stride layer that connects advertising entities to Shopify products where defensible mapping evidence exists. Ambiguous relationships should remain shared or unmapped rather than being forced into one product." },
    { question: "Does Stride use a first-party Pixel?", answer: "Stride Pixel can collect first-party storefront events when a merchant intentionally enables it. Observed behavior remains distinct from provider attribution and is not automatically presented as causal proof." },
    { question: "Does Stride automatically change my ad budgets?", answer: "No silent changes are made. Any provider-write capability must be explicit, permissioned, and merchant-controlled." },
    { question: "What happens when data is missing?", answer: "A metric or recommendation that requires missing evidence should become unavailable or incomplete rather than treating the missing input as factual zero." },
    { question: "How much does Stride cost?", answer: `The current launch configuration lists Essentials at ${STRIDE_PRICING.essentials}/month and Pro at ${STRIDE_PRICING.pro}/month after a 14-day Pro-equivalent trial. Verify the active checkout before purchase.` },
    { question: "How can I delete my Stride data?", answer: "Disconnect supported providers and follow the verified request process on the Data Deletion page. Provider-controlled copies are handled through the provider's own privacy process." },
    { question: "Where can I read about security?", answer: "The Security page explains authentication, provider authorization, tenant boundaries, protected credentials, data integrity, and the responsible disclosure process." },
  ],
};

export default function FaqPage() {
  return <PublicMarketingPage page={faqPage} path="/faq" parentLabel="Stride" parentHref="/" />;
}
