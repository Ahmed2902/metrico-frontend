import { STRIDE_PRICING } from "@/shared/config/pricing";
import type { MarketingPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: `Stride Pricing — ${STRIDE_PRICING.essentials} Essentials · ${STRIDE_PRICING.pro} Pro`,
  description: `Stride pricing for Shopify commerce and advertising intelligence: Essentials at ${STRIDE_PRICING.essentials}/month, Pro at ${STRIDE_PRICING.pro}/month, and a 14-day Pro trial.`,
  path: "/pricing",
  keywords: ["Stride pricing", "Shopify analytics pricing", "ecommerce advertising analytics pricing"],
});

const pricingPage: MarketingPage = {
  slug: "pricing",
  eyebrow: "Pricing",
  title: "A complete one-channel plan. A deeper multi-channel plan.",
  description: "Stride launch pricing and plan structure.",
  summary: `Every new store starts with a 14-day Pro trial. Essentials is ${STRIDE_PRICING.essentials}/month for one Shopify store and one supported paid-media channel. Pro is ${STRIDE_PRICING.pro}/month for all supported paid channels plus cross-channel intelligence, Visitor Journeys, advanced Attribution Paths, multi-channel server-side conversions, and a larger recommendation queue.`,
  points: [
    { title: `Essentials · ${STRIDE_PRICING.essentials}/month`, body: "One Shopify store, one supported ad channel, Shopify commerce/product/inventory analytics, campaign and supported creative intelligence, Product × Ads, Stride Pixel and Session Explorer, server-side purchases for the selected channel, read-only MCP, and up to 10 current recommendations." },
    { title: `Pro · ${STRIDE_PRICING.pro}/month`, body: "Everything in Essentials plus all supported paid channels, cross-channel intelligence, multi-session Visitor Journeys, advanced Attribution Paths, server-side purchases across configured supported channels, and up to 50 current recommendations." },
    { title: "14-day Pro trial", body: "New stores can evaluate the deeper workflow before choosing the complexity level they need. Provider availability still depends on the connectors enabled and authorized for the deployment." },
  ],
  faqs: [
    { question: "How much does Stride cost?", answer: `Essentials is ${STRIDE_PRICING.essentials}/month and Pro is ${STRIDE_PRICING.pro}/month. New stores start with a 14-day Pro trial.` },
    { question: "What is the main difference between Essentials and Pro?", answer: "Essentials is the complete one-channel product. Pro is for multi-channel brands and adds cross-channel intelligence, Visitor Journeys, advanced Attribution Paths, configured multi-channel server-side purchase delivery, and a larger current recommendation allowance." },
    { question: "Is Stride Pixel included in Essentials?", answer: "Yes. Essentials includes Stride Pixel behavior analytics and Session Explorer. Pro adds deeper multi-session Visitor Journeys and advanced Attribution Paths." },
    { question: "Is read-only MCP included?", answer: "Yes. MCP access remains subject to the active plan's provider, recommendation, and advanced-attribution entitlements." },
    { question: "Are server-side conversions included?", answer: "Essentials can use server-side purchase delivery for its selected supported ad channel when configured. Pro can use configured supported destinations across its allowed channels." },
    { question: "Can I cancel?", answer: "Cancellation and renewal behavior is governed by the checkout and billing terms attached to the active subscription. See the Terms and Refund Policy for the public baseline." },
  ],
};

export default function PricingPage() {
  return <PublicMarketingPage page={pricingPage} path="/pricing" parentLabel="Stride" parentHref="/" />;
}
