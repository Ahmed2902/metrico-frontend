export type GuideSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  formula?: string;
};

export type GuideFaq = { question: string; answer: string };

export type Guide = {
  slug: string;
  category: "Shopify analytics" | "Metrics" | "Paid media" | "Product intelligence" | "Creative intelligence" | "Inventory intelligence" | "AI commerce";
  title: string;
  description: string;
  excerpt: string;
  keywords: string[];
  published: string;
  updated: string;
  readingTime: string;
  sections: GuideSection[];
  faqs: GuideFaq[];
  related: string[];
};
