import Link from "next/link";
import { COPY, type Lang } from "../profit-calculator.copy";
import { SEARCH_PAGES, SEARCH_SLUGS, TOOL_TEXT, type SearchSlug } from "../search-pages.copy";

const PROFIT: Record<Lang, string> = { en: "Profit per order calculator", ar: "حاسبة الربح من كل طلب" };

/** Links to the other free tools and guides, in the page's language. */
export function RelatedPages({ lang, current }: { lang: Lang; current: SearchSlug | "profit-calculator" }) {
  const prefix = lang === "ar" ? "/ar" : "";
  const links = [
    { slug: "profit-calculator", eyebrow: COPY[lang].eyebrow, label: PROFIT[lang] },
    ...SEARCH_SLUGS.map((slug) => ({ slug: slug as string, eyebrow: SEARCH_PAGES[slug][lang].eyebrow, label: SEARCH_PAGES[slug][lang].short })),
  ].filter((l) => l.slug !== current);
  return (
    <nav className="mp-related" aria-label={TOOL_TEXT[lang].related}>
      <h2>{TOOL_TEXT[lang].related}</h2>
      <ul>{links.map((l) => <li key={l.slug}><Link className="mp-card" href={`${prefix}/${l.slug}`}><small>{l.eyebrow}</small><span>{l.label}</span></Link></li>)}</ul>
    </nav>
  );
}
