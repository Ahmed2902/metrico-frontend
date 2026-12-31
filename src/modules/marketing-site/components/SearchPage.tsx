import type { Metadata } from "next";
import { TrackedLink } from "@/modules/landing/components/TrackedLink";
import { SEARCH_PAGES, TOOL_TEXT, type SearchSlug } from "../search-pages.copy";
import { TOOLS, type ToolId } from "../search-tools";
import { absoluteUrl, buildPublicMetadata, safeJsonLd } from "../seo";
import { RelatedPages } from "./RelatedPages";
import { SimpleCalculator } from "./SimpleCalculator";
import { SiteShell } from "./SiteShell";

export function searchMetadata(slug: SearchSlug): Metadata {
  const c = SEARCH_PAGES[slug];
  return buildPublicMetadata({ title: c.metaTitle, description: c.description, keywords: c.keywords, path: `/${slug}`, type: slug in TOOLS ? "website" : "article" });
}

/** A page written for one search: a free calculator or a guide, then what it means, then the way into the app. */
export function SearchPage({ slug }: { slug: SearchSlug }) {
  const c = SEARCH_PAGES[slug], t = TOOL_TEXT;
  const publisher = { "@type": "Organization", name: "Metrico", url: absoluteUrl("/") };
  const common = { "@context": "https://schema.org", inLanguage: "en", url: absoluteUrl(`/${slug}`), description: c.description, publisher };
  const schema = c.tool ? { ...common, "@type": "WebApplication", name: c.title, applicationCategory: "BusinessApplication", operatingSystem: "Web", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } } : { ...common, "@type": "Article", headline: c.title, author: publisher };
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <div className="lp-container mp-body">
        <header className="mp-head"><p className="lp-eyebrow">{c.eyebrow}</p><h1>{c.title}</h1><p className="lp-intro">{c.intro}</p></header>
        {c.tool ? <SimpleCalculator id={slug as ToolId} copy={c.tool} /> : null}
        <article className="mp-prose">
          {c.sections.map((s) => (
            <section key={s.h}>
              <h2>{s.h}</h2>
              {s.p.map((p) => <p key={p}>{p}</p>)}
              {s.list ? <ul>{s.list.map((i) => <li key={i}>{i}</li>)}</ul> : null}
              {s.table ? (
                <figure className="mp-card">
                  <figcaption><span>{s.table.caption}</span><span className="lp-pill lp-pill-sample">{t.example_label}</span></figcaption>
                  <table className="mp-table"><caption className="lp-sr">{s.table.caption}</caption><tbody>{s.table.rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table>
                </figure>
              ) : null}
            </section>
          ))}
        </article>
        <section className="mp-card mp-cta"><div><h2>{t.cta.title}</h2><p>{t.cta.body}</p></div><TrackedLink className="lp-btn lp-btn-primary" href="/install" event="footer_install_click" properties={{ origin: `${slug}_en` }}>{t.cta.button}</TrackedLink></section>
        <RelatedPages current={slug} />
      </div>
    </SiteShell>
  );
}
