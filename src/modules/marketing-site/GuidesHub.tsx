import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { guideCategories, guides } from "@/modules/marketing-site/guides";
import { absoluteUrl, safeJsonLd } from "@/modules/marketing-site/seo";

export function GuidesHub() {
  const schema = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: "Metrico Guides",
    description: "Practical guides to Shopify advertising analytics, paid-media metrics, product intelligence, creative analysis, and inventory-aware growth.",
    url: absoluteUrl("/guides"),
    hasPart: guides.map((guide) => ({ "@type": "Article", name: guide.title, url: absoluteUrl(`/guides/${guide.slug}`) })),
  };

  return (
    <main className="lp-dark min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <LandingNav />
      <header className="mx-auto max-w-[1240px] px-5 py-16 sm:px-6 md:py-24 lg:px-8">
        <p className="text-sm font-semibold text-[var(--lp-accent)]">Metrico Guides</p>
        <h1 className="mt-6 max-w-5xl text-5xl font-semibold leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">Practical answers for Shopify brands running paid media.</h1>
        <p className="mt-7 max-w-3xl text-lg leading-8 text-[var(--lp-text-2)] md:text-xl md:leading-9">Guides for understanding advertising metrics, product performance, creatives, attribution, profitability, and inventory context without turning every question into another dashboard.</p>
      </header>

      <div className="mx-auto max-w-[1240px] px-5 pb-20 sm:px-6 md:pb-28 lg:px-8">
        {guideCategories.map((category) => {
          const categoryGuides = guides.filter((guide) => guide.category === category);
          return (
            <section className="border-t border-[var(--lp-line)] py-10 md:py-12" key={category}>
              <div className="grid gap-8 lg:grid-cols-[260px_1fr] lg:gap-14">
                <div><h2 className="text-2xl font-semibold tracking-[-0.03em]">{category}</h2><p className="mt-3 text-sm leading-6 text-[var(--lp-text-3)]">{categoryGuides.length} {categoryGuides.length === 1 ? "guide" : "guides"}</p></div>
                <div className="divide-y divide-[var(--lp-line)] border-y border-[var(--lp-line)]">
                  {categoryGuides.map((guide) => (
                    <Link className="group grid gap-3 py-6 md:grid-cols-[1fr_auto] md:gap-8" href={`/guides/${guide.slug}`} key={guide.slug}>
                      <div><h3 className="text-xl font-semibold tracking-[-0.025em] group-hover:text-[var(--lp-accent)]">{guide.title}</h3><p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--lp-text-2)]">{guide.excerpt}</p></div>
                      <div className="text-sm text-[var(--lp-text-3)] md:text-right"><span className="block">{guide.readingTime}</span><span className="mt-1 block">{guide.updated}</span></div>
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
