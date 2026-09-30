export type CommercialSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type CommercialFaq = {
  question: string;
  answer: string;
};

export type RelatedPage = {
  href: string;
  label: string;
  description: string;
};

export type CommercialPage = {
  path: string;
  eyebrow: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  keywords: string[];
  highlights: string[];
  sections: CommercialSection[];
  faqs: CommercialFaq[];
  related: RelatedPage[];
  updated?: string;
};
