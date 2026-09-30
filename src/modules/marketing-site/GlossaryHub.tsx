import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { glossaryEntries } from "@/modules/marketing-site/glossary";
import { absoluteUrl, safeJsonLd } from "@/modules/marketing-site/seo";

export function GlossaryHub() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: "Stride Ecommerce Advertising Glossary",
    description: "Definitions for ecommerce advertising, Shopify analytics, attribution, creative, and commerce metrics used across Stride.",
    url: absoluteUrl("/glossary"),
    hasDefinedTerm: glossaryEntries.map((entry) => ({
      "@type": "DefinedTerm",
      name: entry.term,
      alternateName: entry.abbreviation,
      description: entry.shortDefinition,
      url: absoluteUrl(`/glossary/${entry.slug}`),
    })),
  };

  return (
    <main className="landing-shell nl-landing min-h-screen bg-[#f7f8f6] text-[#101410]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <LandingNav />
      <header className="border-b border-black/10 bg-[#0b0d0c] text-white">
        <div className="mx-auto max-w-[1200px] px-6 py-20 md:py-28 lg:px-9">
          <span className="text-sm font-semibold uppercase tracking-[0.14em] text-[#9ab7a8]">Stride glossary</span>
          <h1 className="mt-5 max-w-5xl text-5xl font-bold leading-[0.96] tracking-[-0.055em] sm:text-6xl md:text-7xl lg:text-[82px]">The paid-growth terms behind the dashboard—defined without hiding the measurement boundaries.</h1>
          <p className="mt-7 max-w-3xl text-lg leading-8 text-white/68 md:text-xl">Short, direct definitions for ROAS, MER, CPA, attribution, pixels, contribution, creative delivery, and the store metrics Shopify brands use to make paid-media decisions.</p>
        </div>
      </header>

      <section className="mx-auto max-w-[1200px] px-6 py-16 lg:px-9 lg:py-24">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {glossaryEntries.map((entry) => (
            <Link className="group rounded-[24px] border border-black/10 bg-white p-6 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-black/5" href={`/glossary/${entry.slug}`} key={entry.slug}>
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">{entry.abbreviation ?? "Definition"}</span>
              <h2 className="mt-3 text-xl font-bold tracking-[-0.03em]">{entry.term}</h2>
              <p className="mt-3 text-sm leading-6 text-zinc-600">{entry.shortDefinition}</p>
              <span className="mt-5 inline-block text-sm font-semibold">Read definition <span aria-hidden="true">→</span></span>
            </Link>
          ))}
        </div>
      </section>
      <LandingFooter />
    </main>
  );
}
