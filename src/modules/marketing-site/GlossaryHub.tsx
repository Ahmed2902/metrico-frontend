import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { glossaryEntries } from "@/modules/marketing-site/glossary";
import { absoluteUrl, safeJsonLd } from "@/modules/marketing-site/seo";

export function GlossaryHub() {
  const schema = { "@context": "https://schema.org", "@type": "DefinedTermSet", name: "Metrico Ecommerce Advertising Glossary", description: "Definitions for ecommerce advertising, Shopify analytics, attribution, creative, and commerce metrics used across Metrico.", url: absoluteUrl("/glossary"), hasDefinedTerm: glossaryEntries.map((entry) => ({ "@type": "DefinedTerm", name: entry.term, alternateName: entry.abbreviation, description: entry.shortDefinition, url: absoluteUrl(`/glossary/${entry.slug}`) })) };
  return (
    <main className="lp-dark min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <LandingNav />
      <header className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6 md:py-24 lg:px-8">
        <p className="text-sm font-semibold text-[var(--lp-accent)]">Metrico glossary</p>
        <h1 className="mt-6 max-w-5xl text-5xl font-semibold leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">Plain-language definitions for the metrics behind paid growth.</h1>
        <p className="mt-7 max-w-3xl text-lg leading-8 text-[var(--lp-text-2)] md:text-xl md:leading-9">ROAS, MER, CPA, attribution, pixels, contribution, creative delivery, and the commerce metrics Shopify merchants see across Metrico.</p>
      </header>
      <section className="mx-auto max-w-[1200px] px-5 pb-20 sm:px-6 md:pb-28 lg:px-8">
        <div className="grid border-t border-[var(--lp-line)] md:grid-cols-2 lg:grid-cols-3">
          {glossaryEntries.map((entry) => (
            <Link className="group border-b border-[var(--lp-line)] py-7 md:px-6 md:first:pl-0 lg:min-h-[220px]" href={`/glossary/${entry.slug}`} key={entry.slug}>
              <span className="text-xs font-semibold text-[var(--lp-text-3)]">{entry.abbreviation ?? "Definition"}</span>
              <h2 className="mt-3 text-xl font-semibold tracking-[-0.03em] group-hover:text-[var(--lp-accent)]">{entry.term}</h2>
              <p className="mt-3 text-sm leading-6 text-[var(--lp-text-2)]">{entry.shortDefinition}</p>
              <span className="mt-5 inline-block text-sm font-semibold text-[var(--lp-accent)]">Read definition →</span>
            </Link>
          ))}
        </div>
      </section>
      <LandingFooter />
    </main>
  );
}
