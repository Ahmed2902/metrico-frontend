import { STRIDE_PRICING } from "@/shared/config/pricing";
import type { MarketingPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Metrico FAQ",
  description: "Answers about Metrico's Shopify data, advertising integrations, Product × Ads, Metrico Pixel, recommendations, pricing, security, and merchant control.",
  path: "/faq",
  keywords: ["Metrico FAQ", "Shopify advertising analytics FAQ", "Shopify analytics questions"],
});

const faqPage: MarketingPage = {
  slug: "faq",
  eyebrow: "Frequently asked questions",
  title: "What to know before you install Metrico.",
  description: "Metrico product and data FAQ.",
  summary: "Straight answers about what Metrico connects, what merchants can review, how plans work, and which actions stay under your control.",
  points: [
    { title: "Built around Shopify", body: "Metrico uses Shopify for store-side commerce context and connects supported advertising channels for paid-media analysis." },
    { title: "Channel limits stay visible", body: "Meta, TikTok, and Google Ads do not expose identical capabilities, so Metrico only shows the views supported by the connected provider." },
    { title: "You stay in control", body: "Metrico provides analysis and recommendations for review. It does not silently change your campaigns or budgets." },
  ],
  faqs: [
    { question: "What does Metrico do?", answer: "Metrico connects Shopify with supported advertising channels so merchants can review products, campaigns, supported creatives, Product × Ads relationships, inventory context, and recommendations in one product." },
    { question: "Does Metrico replace Shopify Analytics?", answer: "No. Shopify remains the core commerce source. Metrico adds advertising context and merchant-focused review workflows around it." },
    { question: "Does Metrico replace Meta Ads Manager, Google Ads, or TikTok Ads?", answer: "No. Those platforms remain the place for provider-specific campaign management. Metrico helps you review their supported performance data beside Shopify context." },
    { question: "Which advertising providers does Metrico support?", answer: "Metrico supports configured Meta Ads, TikTok Ads, and Google Ads capabilities. Actual availability depends on the integrations enabled for the deployment, provider approval, and the accounts you authorize." },
    { question: "What is Product × Ads?", answer: "Product × Ads connects supported advertising activity with Shopify products where Metrico has a usable mapping. Shared or unclear relationships remain shared or unmapped instead of being forced onto one product." },
    { question: "Does Metrico use a first-party Pixel?", answer: "Metrico Pixel can collect first-party storefront events when enabled by the merchant, including supported session and funnel behavior used in Metrico's storefront analysis." },
    { question: "Does Metrico automatically change my ad budgets?", answer: "No. The current product keeps campaign actions under merchant control." },
    { question: "What happens when required data is missing?", answer: "Metrico can show a metric or recommendation as unavailable or incomplete instead of presenting missing information as a real zero." },
    { question: "How much does Metrico cost?", answer: `Essentials at ${STRIDE_PRICING.essentials}/month and Pro at ${STRIDE_PRICING.pro}/month. Eligible stores can start a ${STRIDE_PRICING.trialDays}-day trial confirmed by Shopify, with Pro-equivalent access.` },
    { question: "How is billing handled?", answer: "Metrico uses the Shopify app subscription flow. The active Shopify checkout is the final source for the subscription a merchant approves." },
    { question: "How can I delete my Metrico data?", answer: "Disconnect supported providers and follow the verified request process on the Data Deletion page. Provider-controlled copies are handled through each provider's own privacy process." },
    { question: "Where can I read about security?", answer: "The Security page covers authentication, provider authorization, tenant boundaries, protected credentials, data handling, and responsible disclosure." },
  ],
};

export default function FaqPage() {
  return <PublicMarketingPage page={faqPage} path="/faq" parentLabel="Metrico" parentHref="/" />;
}
