import type { MarketingPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Stride Pricing",
  description: "Stride launch pricing for Shopify commerce and advertising intelligence, with a 14-day Pro-equivalent trial and current Essentials and Pro plan positioning.",
  path: "/pricing",
  keywords: ["Stride pricing", "Shopify analytics pricing", "ecommerce advertising analytics pricing"],
});

const pricingPage: MarketingPage = {
  slug: "pricing",
  eyebrow: "Pricing",
  title: "Start with the full intelligence workflow. Keep the depth your store needs.",
  description: "Stride launch pricing and plan structure.",
  summary: "The current launch experience gives a new store 14 days of Pro-equivalent access. Public launch pricing lists Essentials at $49/month and Pro at $99/month; the checkout shown at purchase remains the source for the subscription terms actually offered.",
  points: [
    { title: "Essentials · $49/month", body: "The current launch positioning covers one Shopify store with core Shopify commerce, Meta Ads, campaign and creative evidence, Stride Pixel behavior evidence, Product × Ads, and a focused recommendation workspace." },
    { title: "Pro · $99/month", body: "The current Pro positioning adds deeper journey and attribution investigation, broader Product × Ads evidence, expanded analysis surfaces, and a higher active-recommendation allowance." },
    { title: "14-day Pro-equivalent trial", body: "New stores can evaluate the deeper workflow before choosing a launch plan. Provider availability still depends on the connectors actually enabled and authorized in production." },
  ],
  faqs: [
    { question: "How much does Stride cost?", answer: "The current public launch configuration lists Essentials at $49/month and Pro at $99/month. Verify the checkout before purchasing because packaging and billing terms can change." },
    { question: "Is there a free trial?", answer: "The current launch flow offers 14 days of Pro-equivalent access for a new store before a paid plan is selected." },
    { question: "Are every advertising provider and feature included in both plans?", answer: "No assumption should be made from architecture alone. Provider availability depends on production connector readiness, permissions, and the plan details shown in the active product or checkout." },
    { question: "Can I cancel?", answer: "Cancellation and renewal behavior is governed by the checkout and billing terms attached to the active subscription. See the Terms and Refund Policy for the public baseline." },
  ],
};

export default function PricingPage() {
  return <PublicMarketingPage page={pricingPage} path="/pricing" parentLabel="Stride" parentHref="/" />;
}
