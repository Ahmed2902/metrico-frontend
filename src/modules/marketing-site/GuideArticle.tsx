import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { absoluteUrl, safeJsonLd } from "@/modules/marketing-site/seo";
import { relatedGuides, type Guide } from "@/modules/marketing-site/guides";

export function GuideArticle({ guide }: { guide: Guide }) {
  const related = relatedGuides(guide);
  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: guide.title,
      description: guide.description,
      datePublished: guide.published,
      dateModified: guide.updated,
      mainEntityOfPage: absoluteUrl(`/guides/${guide.slug}`),
      author: { "@type": "Organization", name: "Stride", url: absoluteUrl("/") },
      publisher: { "@type": "Organization", name: "Stride", url: absoluteUrl("/") },
      about: guide.keywords,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Guides", item: absoluteUrl("/guides") },
        { "@type": "ListItem", position: 3, name: guide.title, item: absoluteUrl(`/guides/${guide.slug}`) },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: guide.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ];

  return (
    <main className="landing-shell nl-landing min-h-screen bg-[#f7f8f6] text-[#101410]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schemas) }} />
      <LandingNav />
      <article>
        <header className="border-b border-black/10 bg-[#0b0d0c] text-white">
          <div className="mx-auto max-w-[1120px] px-6 py-16 md:py-24 lg:px-9">
            <nav className="flex flex-wrap items-center gap-2 text-sm text-white/50" aria-label="Breadcrumb">
              <Link className="hover:text-white" href="/">Home</Link><span aria-hidden="true">/</span>
              <Link className="hover:text-white" href="/guides">Guides</Link><span aria-hidden="true">/</span>
              <span className="text-white/75" aria-current="page">{guide.category}</span>
            </nav>
            <div className="mt-10 max-w-4xl">
              <span className="text-sm font-semibold uppercase tracking-[0.14em] text-[#9ab7a8]">{guide.category}</span>
              <h1 className="mt-5 text-5xl font-bold leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">{guide.title}</h1>
              <p className="mt-7 max-w-3xl text-lg leading-8 text-white/68 md:text-xl">{guide.excerpt}</p>
              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/45">
                <span>Stride Editorial</span><span>{guide.readingTime}</span><time dateTime={guide.updated}>Updated {new Date(`${guide.updated}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}</time>
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1120px] gap-12 px-6 py-16 lg:grid-cols-[minmax(0,1fr)_240px] lg:px-9 lg:py-24">
          <div className="min-w-0">
            {guide.sections.map((section, index) => (
              <section className={index ? "mt-14 border-t border-black/10 pt-14" : ""} id={`section-${index + 1}`} key={section.heading}>
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">0{index + 1}</span>
                <h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] md:text-4xl">{section.heading}</h2>
                <div className="mt-6 space-y-5 text-[17px] leading-8 text-zinc-650">
                  {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>
                {section.formula ? <div className="mt-7 rounded-2xl border border-black/10 bg-white p-5 font-mono text-sm font-semibold shadow-sm">{section.formula}</div> : null}
                {section.bullets?.length ? <ul className="mt-7 grid gap-3 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">{section.bullets.map((bullet) => <li className="flex gap-3 text-sm leading-6 text-zinc-700" key={bullet}><span className="font-bold text-[#006c5a]" aria-hidden="true">✓</span><span>{bullet}</span></li>)}</ul> : null}
              </section>
            ))}

            <section className="mt-16 border-t border-black/10 pt-14">
              <span className="text-sm font-semibold uppercase tracking-[0.14em] text-zinc-500">FAQ</span>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] md:text-4xl">Questions this guide should answer</h2>
              <div className="mt-7 divide-y divide-black/10 border-y border-black/10">
                {guide.faqs.map((faq) => (
                  <details className="group py-6" key={faq.question}>
                    <summary className="flex cursor-pointer list-none justify-between gap-6 text-lg font-semibold"><span>{faq.question}</span><span className="text-zinc-400 group-open:rotate-45" aria-hidden="true">+</span></summary>
                    <p className="mt-4 max-w-3xl pr-8 text-base leading-7 text-zinc-600">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>

            {related.length ? (
              <section className="mt-16">
                <span className="text-sm font-semibold uppercase tracking-[0.14em] text-zinc-500">Related guides</span>
                <div className="mt-6 grid gap-4 md:grid-cols-3">
                  {related.map((item) => (
                    <Link className="rounded-[22px] border border-black/10 bg-white p-5 transition-all hover:-translate-y-1 hover:shadow-lg" href={`/guides/${item.slug}`} key={item.slug}>
                      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-400">{item.category}</span>
                      <strong className="mt-2 block leading-snug">{item.title}</strong>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="mt-16 rounded-[30px] bg-[#00372e] p-8 text-white md:p-10">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/50">Use the framework on your own store</span>
              <h2 className="mt-4 text-3xl font-bold tracking-[-0.04em]">Connect the evidence instead of rebuilding it in spreadsheets.</h2>
              <p className="mt-4 max-w-2xl leading-7 text-white/70">Stride is designed to connect Shopify commerce truth with supported paid-media evidence while keeping source, account, currency, mapping, and availability boundaries explicit.</p>
              <div className="mt-7 flex flex-wrap gap-3"><Link className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#09090b]" href="/install">Install on Shopify</Link><Link className="rounded-full border border-white/20 px-6 py-3 text-sm font-semibold" href="/features">Explore Stride</Link></div>
            </section>
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-28 rounded-2xl border border-black/10 bg-white p-5">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">In this guide</span>
              <nav className="mt-4 grid gap-3" aria-label="Article sections">
                {guide.sections.map((section, index) => <a className="text-sm leading-5 text-zinc-600 hover:text-zinc-950" href={`#section-${index + 1}`} key={section.heading}>{section.heading}</a>)}
              </nav>
              <Link className="mt-6 block border-t border-black/10 pt-5 text-sm font-semibold" href="/guides">Browse all guides →</Link>
            </div>
          </aside>
        </div>
      </article>
      <LandingFooter />
    </main>
  );
}
