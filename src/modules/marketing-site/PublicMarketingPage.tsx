import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { absoluteUrl, safeJsonLd } from "./seo";
import type { MarketingPage } from "./content";

type Props = { page: MarketingPage; path: string; parentLabel?: string; parentHref?: string };

export function PublicMarketingPage({ page, path, parentLabel = "Stride", parentHref = "/" }: Props) {
  const faq = page.faqs ?? [
    { question: `What does ${page.title.replace(/\.$/, "").toLowerCase()} mean in Stride?`, answer: page.summary },
    { question: "Does Stride merge every data source into one number?", answer: "No. Shopify commerce truth, first-party observed behavior, and provider-reported advertising evidence remain source-labelled and are combined only when the evidence is compatible." },
    { question: "Does Stride automatically change ad campaigns?", answer: "Stride's current product focuses on read-only intelligence, explainable findings, and merchant-controlled decisions rather than silently changing campaigns." },
  ];

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: page.title,
        description: page.description,
        url: absoluteUrl(path),
        isPartOf: { "@type": "WebSite", name: "Stride", url: absoluteUrl("/") },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Stride", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: parentLabel, item: absoluteUrl(parentHref) },
          { "@type": "ListItem", position: 3, name: page.title, item: absoluteUrl(path) },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })),
      },
    ],
  };

  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      <LandingNav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <section className="mx-auto max-w-[1180px] px-6 pb-20 pt-20 md:pb-28 md:pt-28 lg:px-9">
        <nav aria-label="Breadcrumb" className="mb-8 text-sm text-zinc-500">
          <Link className="hover:text-white" href={parentHref}>{parentLabel}</Link><span aria-hidden="true"> / </span><span className="text-zinc-300">{page.eyebrow}</span>
        </nav>
        <span className="inline-flex rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">{page.eyebrow}</span>
        <h1 className="mt-7 max-w-5xl text-5xl font-bold leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">{page.title}</h1>
        <p className="mt-7 max-w-3xl text-lg leading-8 text-zinc-400 md:text-xl">{page.summary}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/install" className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#09090b] transition hover:bg-zinc-200">Install on Shopify</Link>
          <Link href="/pricing" className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/[0.05]">See pricing</Link>
        </div>
      </section>

      <section className="border-y border-white/10 bg-[#0d0d0f]">
        <div className="mx-auto grid max-w-[1180px] gap-px bg-white/10 px-0 md:grid-cols-3">
          {page.points.map((point) => (
            <article key={point.title} className="bg-[#0d0d0f] p-8 md:p-10">
              <h2 className="text-xl font-semibold tracking-[-0.02em]">{point.title}</h2>
              <p className="mt-4 text-base leading-7 text-zinc-400">{point.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-6 py-20 md:py-28 lg:px-9">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Answer engine ready</span>
            <h2 className="mt-4 text-3xl font-bold tracking-[-0.04em] md:text-4xl">Questions merchants ask before acting.</h2>
          </div>
          <div className="divide-y divide-white/10 border-y border-white/10">
            {faq.map((item) => (
              <article key={item.question} className="py-6">
                <h3 className="text-lg font-semibold">{item.question}</h3>
                <p className="mt-3 leading-7 text-zinc-400">{item.answer}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <LandingFooter />
    </main>
  );
}
