import type { Metadata } from "next";
import { TrackedLink } from "@/modules/landing/components/TrackedLink";
import { COPY } from "../profit-calculator.copy";
import { absoluteUrl, buildPublicMetadata, safeJsonLd } from "../seo";
import { ProfitCalculator } from "./ProfitCalculator";
import { RelatedPages } from "./RelatedPages";
import { SiteShell } from "./SiteShell";

const PATH = "/profit-calculator";
const META = { title: "Free Profit and Break-Even ROAS Calculator for COD", description: "Work out your real profit per order after refused parcels, courier fees and cash on delivery fees, and the ROAS your ads need to break even. Free, no sign-up.", keywords: ["break-even ROAS calculator", "COD profit calculator", "Shopify profit calculator", "cash on delivery profit"] };

export const calculatorMetadata: Metadata = buildPublicMetadata({ ...META, path: PATH });

export function CalculatorPage() {
  const c = COPY;
  const schema = { "@context": "https://schema.org", "@type": "WebApplication", name: META.title, url: absoluteUrl(PATH), description: META.description, inLanguage: "en", applicationCategory: "BusinessApplication", operatingSystem: "Web", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: { "@type": "Organization", name: "Metrico", url: absoluteUrl("/") } };
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <div className="lp-container mp-body">
        <header className="mp-head"><p className="lp-eyebrow">{c.eyebrow}</p><h1>{c.title}</h1><p className="lp-intro">{c.intro}</p></header>
        <ProfitCalculator />
        <section className="mp-how"><h2>{c.how.title}</h2><div>{c.how.items.map((i) => <article key={i.q}><h3>{i.q}</h3><p>{i.a}</p></article>)}</div></section>
        <section className="mp-card mp-cta"><div><h2>{c.cta.title}</h2><p>{c.cta.body}</p></div><TrackedLink className="lp-btn lp-btn-primary" href="/install" event="footer_install_click" properties={{ origin: "profit_calculator_en" }}>{c.cta.button}</TrackedLink></section>
        <RelatedPages current="profit-calculator" />
      </div>
    </SiteShell>
  );
}
