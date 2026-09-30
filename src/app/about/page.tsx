import type { MarketingPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "About Stride",
  description: "Stride is building a Shopify commerce and advertising intelligence layer focused on products, campaigns, creatives, inventory, and explainable merchant decisions.",
  path: "/about",
  keywords: ["about Stride", "Shopify commerce intelligence", "ecommerce advertising intelligence"],
});

const aboutPage: MarketingPage = {
  slug: "about",
  eyebrow: "About Stride",
  title: "Built for the gap between the store and the ad platform.",
  description: "About Stride's product philosophy.",
  summary: "Shopify tells a merchant what happened in the store. Advertising platforms tell the merchant what happened inside their own measurement systems. Stride exists to make the operating relationship between those worlds easier to understand without hiding where each number came from.",
  points: [
    { title: "Shopify-first commerce context", body: "Products, orders, refunds, inventory, and store outcomes stay grounded in the commerce system instead of being replaced by ad-platform estimates." },
    { title: "Provider-neutral paid media", body: "Common advertising entities share one operating model where that is safe, while provider identity and attribution semantics remain attached to the evidence." },
    { title: "Explainable decisions", body: "Recommendations should point back to concrete entities and conditions so the merchant can verify the evidence before acting." },
  ],
  faqs: [
    { question: "Is Stride affiliated with Shopify, Meta, Google, or TikTok?", answer: "Stride is a separate product that integrates with supported third-party platforms. Third-party names and trademarks belong to their respective owners." },
    { question: "Why focus on Shopify?", answer: "A focused commerce source lets Stride model product, order, inventory, and paid-media relationships deeply before expanding the commerce layer more broadly." },
    { question: "Who is Stride for?", answer: "Stride is designed for Shopify brands and lean ecommerce teams that want clearer product and paid-media decisions without maintaining a custom analytics stack." },
  ],
};

export default function AboutPage() {
  return <PublicMarketingPage page={aboutPage} path="/about" parentLabel="Stride" parentHref="/" />;
}
