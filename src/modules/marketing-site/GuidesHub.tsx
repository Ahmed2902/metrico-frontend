import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { guideCategories, guides } from "@/modules/marketing-site/guides";
import { absoluteUrl, safeJsonLd } from "@/modules/marketing-site/seo";

export function GuidesHub() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Stride Guides",
    description: "Practical guides to Shopify advertising analytics, paid-media metrics, product intelligence, creative analysis, and inventory-aware growth.",
    url: absoluteUrl("/guides"),
    hasPart: guides.map((guide) => ({
      "@type": "Article",
      name: guide.title,
      url: absoluteUrl(`/guides/${guide.slug}`),
    })),
  };

  return (
    <main className="landing-shell nl-landing min-h-screen bg-[#f7f8f6] text-[#101410]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <LandingNav />
      <header className="border-b border-black/10 bg-[#0b0d0c] text-white">
        <div className="mx-auto max-w-[1240px] px-6 py-20 md:py-28 lg:px-9">
          <span className="text-sm font-semibold uppercase tracking-[0.14em] text-[#9ab7a8]">Stride Guides</span>
          <h1 className="mt-5 max-w-5xl text-5xl font-bold leading-[0.96] tracking-[-0.055em] sm:text-6xl md:text-7xl lg:text-[82px]">Understand the metrics. Keep the source boundaries. Make the next decision clearer.</h1>
          <p className="mt-7 max-w-3xl text-lg leading-8 text-white/68 md:text-xl">Practical Shopify × paid-media guides written around the questions a merchant actually has to answer: attribution, ROAS, MER, products, creatives, reporting, profitability, and inventory pressure.</p>
        </div>
      </header>

      <div className="mx-auto max-w-[1240px] px-6 py-16 lg:px-9 lg:py-24">
        {guideCategories.map((category) => {
          const categoryGuides = guides.filter((guide) => guide.category === category);
          return (
            <section className="border-b border-black/10 py-12 first:pt-0 last:border-0" key={category}>
              <div className="grid gap-7 lg:grid-cols-[260px_1fr]">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">Topic cluster</span>
                  <h2 className="mt-3 text-3xl font-bold tracking-[-0.04em]">{category}</h2>
                  <p className="mt-3 text-sm leading-6 text-zinc-600">{categoryGuides.length} {categoryGuides.length === 1 ? "guide" : "guides"} in this cluster.</p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {categoryGuides.map((guide) => (
                    <Link className="group rounded-[24px] border border-black/10 bg-white p-6 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-black/5" href={`/guides/${guide.slug}`} key={guide.slug}>
                      <div className="flex items-center justify-between gap-4 text-xs font-semibold uppercase tracking-[0.12em] text-zinc-400"><span>{guide.readingTime}</span><span>{guide.updated}</span></div>
                      <h3 className="mt-4 text-xl font-bold leading-snug tracking-[-0.025em]">{guide.title}</h3>
                      <p className="mt-3 text-sm leading-6 text-zinc-600">{guide.excerpt}</p>
                      <span className="mt-5 inline-block text-sm font-semibold">Read guide <span aria-hidden="true">→</span></span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>
      <LandingFooter />
    </main>
  );
}
