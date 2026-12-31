import Link from "next/link";
import { COPY } from "../profit-calculator.copy";
import { SEARCH_PAGES, SEARCH_SLUGS, TOOL_TEXT, type SearchSlug } from "../search-pages.copy";

/** Links to the other free tools and guides. */
export function RelatedPages({ current }: { current: SearchSlug | "profit-calculator" }) {
  const links = [
    { slug: "profit-calculator", eyebrow: COPY.eyebrow, label: "Profit per order calculator" },
    ...SEARCH_SLUGS.map((slug) => ({ slug: slug as string, eyebrow: SEARCH_PAGES[slug].eyebrow, label: SEARCH_PAGES[slug].short })),
  ].filter((l) => l.slug !== current);
  return (
    <nav className="mp-related" aria-label={TOOL_TEXT.related}>
      <h2>{TOOL_TEXT.related}</h2>
      <ul>{links.map((l) => <li key={l.slug}><Link className="mp-card" href={`/${l.slug}`}><small>{l.eyebrow}</small><span>{l.label}</span></Link></li>)}</ul>
    </nav>
  );
}
