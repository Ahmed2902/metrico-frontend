import Link from "next/link";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { absoluteUrl, safeJsonLd } from "@/modules/marketing-site/seo";
import type { CommercialPage as CommercialPageData } from "@/modules/marketing-site/content/types";

function humanize(value: string) {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function CommercialPage({ page }: { page: CommercialPageData }) {
  const segments = page.path.split("/").filter(Boolean);
  const breadcrumbItems = [
    { name: "Home", item: absoluteUrl("/") },
    ...segments.map((segment, index) => ({
      name: index === segments.length - 1 ? page.title : humanize(segment),
      item: absoluteUrl(`/${segments.slice(0, index + 1).join("/")}`),
    })),
  ];

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: page.title,
      url: absoluteUrl(`/${page.path}`),
      description: page.description,
      dateModified: page.updated ?? "2026-09-30",
      isPartOf: { "@type": "WebSite", name: "Stride", url: absoluteUrl("/") },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbItems.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: item.item,
      })),
    },
    ...(page.faqs.length
      ? [{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: page.faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        }]
      : []),
  ];

  return (
    <main className="landing-shell nl-landing min-h-screen bg-[#f7f8f6] text-[#111512]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schemas) }} />
      <LandingNav />

      <article>
        <header className="border-b border-black/10 bg-[#0b0d0c] text-white">
          <div className="mx-auto max-w-[1240px] px-6 py-20 md:py-28 lg:px-9 lg:py-32">
            <nav className="mb-10 flex flex-wrap items-center gap-2 text-sm text-white/50" aria-label="Breadcrumb">
              {breadcrumbItems.map((item, index) => (
                <span className="flex items-center gap-2" key={item.item}>
                  {index ? <span aria-hidden="true">/</span> : null}
                  {index === breadcrumbItems.length - 1 ? (
                    <span aria-current="page" className="text-white/75">{item.name}</span>
                  ) : (
                    <Link className="transition-colors hover:text-white" href={new URL(item.item).pathname}>{item.name}</Link>
                  )}
                </span>
              ))}
            </nav>

            <div className="max-w-4xl">
              <span className="text-sm font-semibold uppercase tracking-[0.14em] text-[#9ab7a8]">{page.eyebrow}</span>
              <h1 className="mt-5 text-5xl font-bold leading-[0.96] tracking-[-0.055em] sm:text-6xl md:text-7xl lg:text-[84px]">{page.h1}</h1>
              <p className="mt-7 max-w-3xl text-lg leading-relaxed text-white/68 md:text-xl">{page.lead}</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link className="rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-[#09090b] transition-transform hover:-translate-y-0.5" href="/signup">Start with Stride <span aria-hidden="true">↗</span></Link>
                <Link className="rounded-full border border-white/15 px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:border-white/35" href="/pricing">See pricing</Link>
              </div>
            </div>
          </div>
        </header>

        <section className="border-b border-black/10 bg-white">
          <div className="mx-auto grid max-w-[1240px] gap-px bg-black/10 px-0 sm:grid-cols-2 lg:grid-cols-4">
            {page.highlights.map((highlight) => (
              <div className="bg-white px-6 py-7 lg:px-8" key={highlight}>
                <span className="text-xs font-semibold uppercase tracking-[0.13em] text-zinc-400">What this page answers</span>
                <p className="mt-3 text-base font-semibold leading-snug text-zinc-900">{highlight}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mx-auto max-w-[1240px] px-6 py-20 md:py-28 lg:px-9">
          <div className="grid gap-7 lg:grid-cols-2">
            {page.sections.map((section, index) => (
              <section className={`rounded-[30px] border border-black/10 p-7 md:p-9 ${index === 0 ? "bg-[#00372e] text-white lg:col-span-2" : "bg-white"}`} key={section.heading}>
                <span className={`text-xs font-semibold uppercase tracking-[0.14em] ${index === 0 ? "text-white/50" : "text-zinc-400"}`}>0{index + 1}</span>
                <h2 className="mt-4 max-w-3xl text-3xl font-bold tracking-[-0.04em] md:text-4xl">{section.heading}</h2>
                <div className={`mt-5 max-w-4xl space-y-4 text-base leading-7 ${index === 0 ? "text-white/72" : "text-zinc-600"}`}>
                  {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>
                {section.bullets?.length ? (
                  <ul className={`mt-6 grid gap-3 ${index === 0 ? "text-white/78" : "text-zinc-700"}`}>
                    {section.bullets.map((bullet) => <li className="flex gap-3 text-sm leading-6" key={bullet}><span aria-hidden="true">✓</span><span>{bullet}</span></li>)}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>

          {page.faqs.length ? (
            <section className="mt-20 border-t border-black/10 pt-16">
              <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr]">
                <div><span className="text-sm font-semibold uppercase tracking-[0.14em] text-zinc-500">Answers</span><h2 className="mt-4 text-4xl font-bold tracking-[-0.05em] md:text-5xl">Frequently asked questions</h2></div>
                <div className="divide-y divide-black/10 border-y border-black/10">
                  {page.faqs.map((faq) => (
                    <details className="group py-6" key={faq.question}>
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-lg font-semibold"><span>{faq.question}</span><span className="text-zinc-400 group-open:rotate-45" aria-hidden="true">+</span></summary>
                      <p className="mt-4 max-w-3xl pr-8 text-base leading-7 text-zinc-600">{faq.answer}</p>
                    </details>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {page.related.length ? (
            <section className="mt-20">
              <div className="flex items-end justify-between gap-5"><div><span className="text-sm font-semibold uppercase tracking-[0.14em] text-zinc-500">Keep exploring</span><h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] md:text-4xl">Related Stride pages</h2></div></div>
              <div className="mt-7 grid gap-4 md:grid-cols-3">
                {page.related.map((item) => (
                  <Link className="group rounded-[24px] border border-black/10 bg-white p-6 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-black/5" href={item.href} key={item.href}>
                    <strong className="text-lg">{item.label}</strong>
                    <p className="mt-3 text-sm leading-6 text-zinc-600">{item.description}</p>
                    <span className="mt-5 inline-block text-sm font-semibold">Explore <span aria-hidden="true">→</span></span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </article>

      <LandingFooter />
    </main>
  );
}
