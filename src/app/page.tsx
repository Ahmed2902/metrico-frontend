import { STRIDE_PRICING } from "@/shared/config/pricing";
import type { Metadata } from "next";
import "@/modules/landing/landing-home.css";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { HomeHero } from "@/modules/landing/components/HomeHero";
import { MoneyStory } from "@/modules/landing/components/MoneyStory";
import { Highlights } from "@/modules/landing/components/Highlights";
import { PocketSection } from "@/modules/landing/components/PocketSection";
import { McpSection } from "@/modules/landing/components/McpSection";
import { DemoSection } from "@/modules/landing/components/DemoSection";
import { PricingSection } from "@/modules/landing/components/PricingSection";
import { FAQSection } from "@/modules/landing/components/FAQSection";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingAnalytics } from "@/modules/landing/components/LandingAnalytics";
import { LandingMotion } from "@/modules/landing/components/LandingMotion";
import { absoluteUrl, buildPublicMetadata, safeJsonLd } from "@/modules/marketing-site/seo";

/* What the home page says, in one sentence. It matches the visible claims and the structured data below. */
const LANDING_DESCRIPTION = "Metrico turns Shopify orders, costs and ad spend into one profit statement, with stock, campaign decisions and visitor journeys. Read-only reporting from Meta Ads, TikTok Ads and Google Ads; purchases sent to TikTok and Meta. Bosta, Paymob and Kashier supported.";

export const metadata: Metadata = buildPublicMetadata({
  title: "Metrico — Shopify Commerce & Advertising Intelligence",
  description: LANDING_DESCRIPTION,
  path: "/",
  keywords: [
    "Shopify advertising analytics",
    "Shopify ad intelligence",
    "product ad performance",
    "creative intelligence",
    "campaign intelligence",
    "inventory aware advertising",
  ],
});

const softwareApplicationSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Metrico",
  url: absoluteUrl("/"),
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: LANDING_DESCRIPTION,
  featureList: [
    "Money statement from Shopify orders, costs and ad spend, with the source of each line",
    "Money by stage: Shopify sales, after costs, Bosta courier cash with its COD fee, and Paymob and Kashier gateway cash matched to Shopify orders by exact order number",
    "Payment gateway fees reported by Paymob and Kashier counted against profit",
    "Stock, days of cover and restock review",
    "Read-only reporting from Meta Ads, TikTok Ads and Google Ads",
    "Campaign-level ad decisions and suggestions",
    "Metrico Pixel visitor journeys, funnels and first-party attribution",
    "Purchases sent to TikTok and Meta after setup and consent",
    "Merchant-controlled recommendations",
    "Read-only MCP access for AI assistants: money, ads, stock and storefront tools",
  ],
  offers: [
    { "@type": "Offer", name: "Essentials", price: STRIDE_PRICING.essentials.slice(1), priceCurrency: "USD", url: absoluteUrl("/#pricing") },
    { "@type": "Offer", name: "Pro", price: STRIDE_PRICING.pro.slice(1), priceCurrency: "USD", url: absoluteUrl("/#pricing") },
  ],
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Metrico",
  url: absoluteUrl("/"),
  description: LANDING_DESCRIPTION,
};

export default function HomePage() {
  return (
    <main className="lp-dark lp-home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareApplicationSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationSchema) }} />
      <LandingAnalytics />
      <LandingMotion />
      <LandingNav light />
      <HomeHero />
      <MoneyStory />
      <Highlights />
      <McpSection />
      <DemoSection />
      <PocketSection />
      <PricingSection />
      <FAQSection />
      <LandingFooter light />
    </main>
  );
}
