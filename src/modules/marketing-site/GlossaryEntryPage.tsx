import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { findGuide } from "@/modules/marketing-site/guides";
import { findGlossaryEntry, type GlossaryEntry } from "@/modules/marketing-site/glossary";
import { absoluteUrl, safeJsonLd } from "@/modules/marketing-site/seo";

export function GlossaryEntryPage({ entry }: { entry: GlossaryEntry }) {
  const relatedTerms = entry.relatedTerms.flatMap((slug) => {
    const item = findGlossaryEntry(slug);
    return item ? [item] : [];
  });
  const relatedGuides = entry.relatedGuides.flatMap((slug) => {
    const item = findGuide(slug);
    return item ? [item] : [];
  });
  const displayName = entry.abbreviation ? `${entry.term} (${entry.abbreviation})` : entry.term;
  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: displayName,
      description: entry.shortDefinition,
      url: absoluteUrl(`/glossary/${entry.slug}`),
      dateModified: "2026-09-30",
      mainEntity: {
        "@type": "DefinedTerm",
        name: entry.term,
        alternateName: entry.abbreviation,
        description: entry.shortDefinition,
        inDefinedTermSet: absoluteUrl("/glossary"),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Glossary", item: absoluteUrl("/glossary") },
        { "@type": "ListItem", position: 3, name: displayName, item: absoluteUrl(`/glossary/${entry.slug}`) },
      ],
    },
  ];

  return (
    <main className="landing-shell nl-landing min-h-screen bg-[#f7f8f6] text-[#101410]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schemas) }} />
      <LandingNav />
      <article>
        <header className="border-b border-black/10 bg-[#0b0d0c] text-white">
          <div className="mx-auto max-w-[1040px] px-6 py-16 md:py-24 lg:px-9">
            <nav className="flex items-center gap-2 text-sm text-white/50" aria-label="Breadcrumb"><Link className="hover:text-white" href="/">Home</Link><span>/</span><Link className="hover:text-white" href="/glossary">Glossary</Link></nav>
            <span className="mt-10 block text-sm font-semibold uppercase tracking-[0.14em] text-[#9ab7a8]">Stride glossary</span>
            <h1 className="mt-4 text-5xl font-bold tracking-[-0.055em] sm:text-6xl md:text-7xl">{displayName}</h1>
            <p className="mt-7 max-w-3xl text-xl leading-8 text-white/75">{entry.shortDefinition}</p>
          </div>
        </header>

        <div className="mx-auto max-w-[1040px] px-6 py-16 lg:px-9 lg:py-24">
          <section className="grid gap-7 md:grid-cols-[190px_1fr]">
            <div><span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">Definition</span></div>
            <div><p className="text-xl leading-9 text-zinc-700">{entry.description}</p></div>
          </section>

          {entry.formula || entry.example ? (
            <section className="mt-12 grid gap-4 md:grid-cols-2">
              {entry.formula ? <div className="rounded-[24px] border border-black/10 bg-white p-6"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">Formula</span><p className="mt-4 font-mono text-base font-semibold leading-7">{entry.formula}</p></div> : null}
              {entry.example ? <div className="rounded-[24px] border border-black/10 bg-[#00372e] p-6 text-white"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/50">Example</span><p className="mt-4 text-base font-semibold leading-7 text-white/85">{entry.example}</p></div> : null}
            </section>
          ) : null}

          <section className="mt-14 border-t border-black/10 pt-12">
            <h2 className="text-3xl font-bold tracking-[-0.04em]">What to remember</h2>
            <ul className="mt-6 grid gap-3 md:grid-cols-3">{entry.notes.map((note) => <li className="rounded-2xl border border-black/10 bg-white p-5 text-sm leading-6 text-zinc-650" key={note}>{note}</li>)}</ul>
          </section>

          <section className="mt-14 grid gap-10 border-t border-black/10 pt-12 md:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.035em]">Related terms</h2>
              <div className="mt-5 flex flex-wrap gap-2">{relatedTerms.map((item) => <Link className="rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-semibold hover:border-black/25" href={`/glossary/${item.slug}`} key={item.slug}>{item.abbreviation ?? item.term}</Link>)}</div>
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.035em]">Go deeper</h2>
              <div className="mt-5 grid gap-3">{relatedGuides.map((guide) => <Link className="rounded-2xl border border-black/10 bg-white p-4 text-sm font-semibold leading-5 hover:border-black/25" href={`/guides/${guide.slug}`} key={guide.slug}>{guide.title} <span aria-hidden="true">→</span></Link>)}</div>
            </div>
          </section>
        </div>
      </article>
      <LandingFooter />
    </main>
  );
}
