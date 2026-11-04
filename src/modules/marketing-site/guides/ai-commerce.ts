import type { Guide } from "./types";

const date = "2026-11-04";

export const aiCommerceGuides: Guide[] = [
  {
    slug: "shopify-ai-search-visibility",
    category: "AI commerce",
    title: "Shopify AI Search Visibility: A Practical GEO Checklist",
    description: "A practical guide to improving Shopify product information for AI-assisted shopping and checking what can actually be measured.",
    excerpt: "Better AI product discovery starts with honest, complete, crawlable product information—not guaranteed placements or a secret optimization file.",
    keywords: ["Shopify GEO", "Shopify AI search optimization", "Shopify AI product discovery", "generative engine optimization ecommerce"],
    published: date, updated: date, readingTime: "7 min read",
    sections: [
      {
        heading: "Start with product facts shoppers can verify.",
        paragraphs: [
          "Generative Engine Optimization (GEO) is a name for making your business easier to understand and discover in AI-powered search and shopping. It is not a guaranteed way to enter a model's recommendations. For Shopify merchants, clear product naming, accurate pricing and availability, detailed descriptions, real imagery, relevant attributes, and trustworthy customer policies matter more than keyword repetition.",
          "Audit each important product for a specific title, appropriate category and vendor, useful variant details, price, inventory status and factual differentiators. Do not manufacture testimonials, safety claims or attributes simply to fill a field.",
        ],
        bullets: ["Give each product a descriptive, unique title and URL handle.", "Use factual descriptions that answer likely purchase questions.", "Ensure price, variant and availability information is current.", "Keep images and alt text useful to humans and accessible technologies."],
      },
      {
        heading: "Check crawlability and existing Shopify discovery surfaces.",
        paragraphs: [
          "Google's own guidance for AI search experiences emphasizes traditional search fundamentals. Your store's important public pages should be accessible, useful and properly linked. Product structured data and Merchant Center / Shopify Catalog eligibility help downstream systems understand merchandise, but no single file guarantees placement in ChatGPT, Gemini, Perplexity or AI Overviews.",
          "Shopify already provides merchant-focused agent discovery files in eligible storefronts. Audit robots rules, canonical URLs, merchant feeds, product schema, collection navigation, and blocked resources rather than creating duplicate files or intentionally exposing private customer information.",
        ],
        bullets: ["Review product canonical URLs, internal links and live page accessibility.", "Check structured Product and Offer information for accuracy.", "Check whether product feeds and platform shopping integrations are eligible.", "Do not allow bots to access merchant dashboards, checkout secrets or personal records."],
      },
      {
        heading: "Separate measurable referrals from unknown AI mentions.",
        paragraphs: [
          "If a recognized AI assistant sends a customer to your store and the referrer or campaign tag survives the journey, first-party analytics may be able to report that visit. Some assistants strip referrers, shoppers copy links, and Google's AI search traffic may look like ordinary Google traffic. These missing signals should remain unknown, not be counted as zero AI visibility.",
          "Link eligible referred storefront sessions with actual Shopify orders to estimate observed shopping outcomes, but avoid claiming that a chatbot caused the purchase. Separate referral observations from platform attribution, model citations, impressions, and ranking probes.",
        ],
        bullets: ["Keep identified referrers and explicitly tagged sessions separate.", "Count a linked Shopify order once even if there are multiple touches.", "Show measurement windows, consent coverage and truncation limits.", "Validate improvements with real merchants rather than invented AI search scores."],
      },
      {
        heading: "A realistic weekly improvement routine.",
        paragraphs: [
          "Start with your highest-value products, fix incomplete source data in Shopify, and verify the changes on the public product pages. Then inspect coverage in Google Search Console, your shopping feeds and any observed AI referrals. Record the changes and dates so an eventual trend can be interpreted instead of attributing every order increase to GEO.",
        ],
        bullets: ["Choose 10 priority products with meaningful stock and commercial relevance.", "Fix missing product facts and verify live theme output.", "Review merchant feeds and search console coverage.", "Measure identifiable referral visits and linked orders without promising recommendation placement."],
      },
    ],
    faqs: [
      { question: "Does Shopify need a separate llms.txt generator?", answer: "Not necessarily. Shopify already provides AI-oriented discovery files for merchant storefronts; standard SEO, structured product data and accurate catalog content remain essential. An extra file is not an AI placement guarantee." },
      { question: "Can I know how often ChatGPT recommended my store?", answer: "Not from website referrer analytics alone. You can measure some identifiable visits, but citations, unclicked mentions, and many app referrals are not visible in site logs." },
      { question: "Is GEO different from SEO?", answer: "GEO focuses on AI-powered discovery, but most prerequisites overlap with SEO: useful, accessible, factual content and reliable structured business information." },
    ],
    related: ["shopify-ad-analytics", "product-level-ad-performance"],
  },
];
