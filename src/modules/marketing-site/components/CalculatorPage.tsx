import type { Metadata } from "next";
import { TrackedLink } from "@/modules/landing/components/TrackedLink";
import { COPY, type Lang } from "../profit-calculator.copy";
import { absoluteUrl, buildPublicMetadata, safeJsonLd } from "../seo";
import { ProfitCalculator } from "./ProfitCalculator";
import { RelatedPages } from "./RelatedPages";
import { SiteShell } from "./SiteShell";

const PATHS: Record<Lang, string> = { en: "/profit-calculator", ar: "/ar/profit-calculator" };
const META: Record<Lang, { title: string; description: string; keywords: string[] }> = {
  en: { title: "Free Profit and Break-Even ROAS Calculator for COD", description: "Work out your real profit per order after refused parcels, courier fees and cash on delivery fees, and the ROAS your ads need to break even. Free, no sign-up.", keywords: ["break-even ROAS calculator", "COD profit calculator", "Shopify profit calculator", "cash on delivery profit"] },
  ar: { title: "حاسبة الربح وعائد التعادل ROAS للدفع عند الاستلام", description: "احسب ربحك الحقيقي من كل طلب بعد الشحنات المرفوضة ومصاريف الشحن والتحصيل، واعرف عائد التعادل لإعلاناتك. مجانًا وبدون تسجيل.", keywords: ["حاسبة الربح", "حساب ROAS", "عائد التعادل", "الدفع عند الاستلام", "حساب أرباح المتجر"] },
};

export function calculatorMetadata(lang: Lang): Metadata {
  const base = buildPublicMetadata({ ...META[lang], path: PATHS[lang] });
  return { ...base, alternates: { ...base.alternates, languages: { en: absoluteUrl(PATHS.en), ar: absoluteUrl(PATHS.ar), "x-default": absoluteUrl(PATHS.en) } } };
}

export function CalculatorPage({ lang }: { lang: Lang }) {
  const c = COPY[lang];
  const schema = { "@context": "https://schema.org", "@type": "WebApplication", name: META[lang].title, url: absoluteUrl(PATHS[lang]), description: META[lang].description, inLanguage: lang, applicationCategory: "BusinessApplication", operatingSystem: "Web", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: { "@type": "Organization", name: "Metrico", url: absoluteUrl("/") } };
  return (
    <SiteShell lang={lang} other={c.other}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <div className="lp-container mp-body">
        <header className="mp-head"><p className="lp-eyebrow">{c.eyebrow}</p><h1>{c.title}</h1><p className="lp-intro">{c.intro}</p></header>
        <ProfitCalculator lang={lang} />
        <section className="mp-how"><h2>{c.how.title}</h2><div>{c.how.items.map((i) => <article key={i.q}><h3>{i.q}</h3><p>{i.a}</p></article>)}</div></section>
        <section className="mp-card mp-cta"><div><h2>{c.cta.title}</h2><p>{c.cta.body}</p></div><TrackedLink className="lp-btn lp-btn-primary" href="/install" event="footer_install_click" properties={{ origin: `profit_calculator_${lang}` }}>{c.cta.button}</TrackedLink></section>
        <RelatedPages lang={lang} current="profit-calculator" />
      </div>
    </SiteShell>
  );
}
