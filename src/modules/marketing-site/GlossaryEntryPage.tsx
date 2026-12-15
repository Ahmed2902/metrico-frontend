import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { findGuide } from "@/modules/marketing-site/guides";
import { findGlossaryEntry, type GlossaryEntry } from "@/modules/marketing-site/glossary";
import { absoluteUrl, safeJsonLd } from "@/modules/marketing-site/seo";

export function GlossaryEntryPage({ entry }: { entry: GlossaryEntry }) {
  const relatedTerms = entry.relatedTerms.flatMap((slug) => { const item = findGlossaryEntry(slug); return item ? [item] : []; });
  const relatedGuides = entry.relatedGuides.flatMap((slug) => { const item = findGuide(slug); return item ? [item] : []; });
  const displayName = entry.abbreviation ? `${entry.term} (${entry.abbreviation})` : entry.term;
  const schemas = [
    { "@context": "https://schema.org", "@type": "WebPage", name: displayName, description: entry.shortDefinition, url: absoluteUrl(`/glossary/${entry.slug}`), dateModified: "2026-09-30", mainEntity: { "@type": "DefinedTerm", name: entry.term, alternateName: entry.abbreviation, description: entry.shortDefinition, inDefinedTermSet: absoluteUrl("/glossary") } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") }, { "@type": "ListItem", position: 2, name: "Glossary", item: absoluteUrl("/glossary") }, { "@type": "ListItem", position: 3, name: displayName, item: absoluteUrl(`/glossary/${entry.slug}`) }] },
  ];

  return (
    <main className="lp-dark min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schemas) }} />
      <LandingNav />
      <article>
        <header className="border-b border-[var(--lp-line)]">
          <div className="mx-auto max-w-[960px] px-5 py-14 sm:px-6 md:py-20">
            <nav className="flex items-center gap-2 text-sm text-[var(--lp-text-3)]" aria-label="Breadcrumb"><Link className="hover:text-[var(--lp-text)]" href="/">Home</Link><span>/</span><Link className="hover:text-[var(--lp-text)]" href="/glossary">Glossary</Link></nav>
            <p className="mt-10 text-sm font-semibold text-[var(--lp-accent)]">Metrico glossary</p>
            <h1 className="mt-4 text-5xl tracking-[-0.055em] sm:text-6xl md:text-7xl">{displayName}</h1>
            <p className="mt-7 max-w-3xl text-xl leading-9 text-[var(--lp-text-2)]">{entry.shortDefinition}</p>
          </div>
        </header>

        <div className="mx-auto max-w-[960px] px-5 py-14 sm:px-6 md:py-20">
          <section className="grid gap-7 md:grid-cols-[170px_1fr]">
            <div><span className="text-xs font-semibold text-[var(--lp-text-3)]">Definition</span></div>
            <div><p className="text-xl leading-9 text-[var(--lp-text-2)]">{entry.description}</p></div>
          </section>

          {entry.formula || entry.example ? <section className="mt-12 grid gap-5 md:grid-cols-2">
            {entry.formula ? <div className="rounded-xl border border-[var(--lp-line)] bg-[var(--lp-surface)] p-6"><span className="text-xs font-semibold text-[var(--lp-text-3)]">Formula</span><p className="mt-4 font-mono text-base font-semibold leading-7">{entry.formula}</p></div> : null}
            {entry.example ? <div className="rounded-xl border border-[var(--lp-line)] bg-[var(--lp-raised)] p-6 text-white"><span className="text-xs font-semibold text-white/50">Example</span><p className="mt-4 text-base font-semibold leading-7 text-white/80">{entry.example}</p></div> : null}
          </section> : null}

          <section className="mt-14 border-t border-[var(--lp-line)] pt-12">
            <h2 className="text-3xl tracking-[-0.04em]">What to remember</h2>
            <ul className="mt-6 divide-y divide-[var(--lp-line)] border-y border-[var(--lp-line)]">{entry.notes.map((note) => <li className="py-5 text-base leading-7 text-[var(--lp-text-2)]" key={note}>{note}</li>)}</ul>
          </section>

          <section className="mt-14 grid gap-10 border-t border-[var(--lp-line)] pt-12 md:grid-cols-2">
            <div><h2 className="text-2xl tracking-[-0.035em]">Related terms</h2><div className="mt-5 flex flex-wrap gap-2">{relatedTerms.map((item) => <Link className="rounded-lg border border-[var(--lp-line)] bg-[var(--lp-surface)] px-4 py-2 text-sm font-semibold hover:border-[var(--lp-line-strong)]" href={`/glossary/${item.slug}`} key={item.slug}>{item.abbreviation ?? item.term}</Link>)}</div></div>
            <div><h2 className="text-2xl tracking-[-0.035em]">Go deeper</h2><div className="mt-5 grid divide-y divide-[var(--lp-line)] border-y border-[var(--lp-line)]">{relatedGuides.map((guide) => <Link className="py-4 text-sm font-semibold leading-5 hover:text-[var(--lp-accent)]" href={`/guides/${guide.slug}`} key={guide.slug}>{guide.title} <span aria-hidden="true">→</span></Link>)}</div></div>
          </section>
        </div>
      </article>
      <LandingFooter />
    </main>
  );
}
