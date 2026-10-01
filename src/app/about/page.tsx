import type { MarketingPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "About Stride",
  description: "Stride is a Shopify commerce and advertising intelligence app focused on products, campaigns, creatives, inventory, and merchant-controlled recommendations.",
  path: "/about",
  keywords: ["about Stride", "Shopify commerce intelligence", "ecommerce advertising intelligence"],
});

const aboutPage: MarketingPage = {
  slug: "about",
  eyebrow: "About Stride",
  title: "Built for the decisions between your store and your ad channels.",
  description: "About Stride's product philosophy.",
  summary: "Shopify tells you what happened in the store. Advertising platforms tell you what happened in their campaigns. Stride brings the useful parts together so a small brand team can understand what deserves attention without maintaining a custom analytics stack.",
  points: [
    { title: "Shopify at the center", body: "Product, order, and inventory context comes from the store so advertising performance stays connected to what the business is actually selling." },
    { title: "Supported ad channels", body: "Meta Ads, TikTok Ads, and Google Ads connect to the same Stride workflow while channel-specific differences remain visible." },
    { title: "Merchant-controlled decisions", body: "Stride helps you review products, campaigns, creatives, and recommendations. The decision to change a campaign stays with the merchant." },
  ],
  faqs: [
    { question: "Is Stride affiliated with Shopify, Meta, Google, or TikTok?", answer: "Stride is a separate product that integrates with supported third-party platforms. Third-party names and trademarks belong to their respective owners." },
    { question: "Why focus on Shopify?", answer: "Stride is designed around the product, order, inventory, and advertising questions Shopify merchants deal with every day." },
    { question: "Who is Stride for?", answer: "Stride is designed for Shopify brands and lean ecommerce teams that want clearer product and paid-media decisions without maintaining a custom analytics stack." },
  ],
};

export default function AboutPage() {
  return <PublicMarketingPage page={aboutPage} path="/about" parentLabel="Stride" parentHref="/" />;
}
