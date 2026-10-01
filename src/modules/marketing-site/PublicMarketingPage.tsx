import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { absoluteUrl, safeJsonLd } from "./seo";
import type { MarketingPage } from "./content";

type Props = { page: MarketingPage; path: string; parentLabel?: string; parentHref?: string };

export function PublicMarketingPage({ page, path, parentLabel = "Stride", parentHref = "/" }: Props) {
  const faq = page.faqs ?? [
    { question: `What should I know about ${page.title.replace(/\.$/, "").toLowerCase()}?`, answer: page.summary },
    { question: "How does this fit into Stride?", answer: "Stride connects Shopify with supported advertising channels so merchants can review commerce and paid-media performance in one product." },
    { question: "Does Stride automatically change campaigns?", answer: "No. Stride provides analysis and recommendations for merchant review; campaign changes remain under merchant control." },
  ];

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", name: page.title, description: page.description, url: absoluteUrl(path), isPartOf: { "@type": "WebSite", name: "Stride", url: absoluteUrl("/") } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Stride", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: parentLabel, item: absoluteUrl(parentHref) },
        { "@type": "ListItem", position: 3, name: page.title, item: absoluteUrl(path) },
      ] },
      { "@type": "FAQPage", mainEntity: faq.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })) },
    ],
  };

  return (
    <main className="min-h-screen bg-[#fafaf8] text-[#202124]">
      <LandingNav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <section className="mx-auto max-w-[1240px] px-5 pb-20 pt-16 sm:px-6 md:pb-28 md:pt-24 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-10 text-sm text-[#8a8d92]"><Link className="hover:text-[#202124]" href={parentHref}>{parentLabel}</Link><span aria-hidden="true"> / </span><span className="text-[#595d64]">{page.eyebrow}</span></nav>
        <p className="text-sm font-semibold text-[#4668d8]">{page.eyebrow}</p>
        <h1 className="mt-6 max-w-5xl text-5xl font-semibold leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">{page.title}</h1>
        <p className="mt-7 max-w-3xl text-lg leading-8 text-[#595d64] md:text-xl md:leading-9">{page.summary}</p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/install" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#202124] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#34363a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-2">Install on Shopify</Link>
          <Link href="/pricing" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#d7d7d2] bg-white px-6 text-sm font-semibold text-[#202124] transition-colors hover:bg-[#f4f4f0]">See pricing</Link>
        </div>
      </section>

      <section className="border-y border-[#e5e5e1] bg-white">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-6 lg:px-8">
          {page.points.map((point, index) => (
            <article key={point.title} className="grid gap-4 border-b border-[#e5e5e1] py-9 last:border-b-0 md:grid-cols-[80px_0.8fr_1.2fr] md:gap-8 md:py-11">
              <span className="text-sm font-semibold text-[#9a9ca1]">0{index + 1}</span>
              <h2 className="text-2xl font-semibold tracking-[-0.03em]">{point.title}</h2>
              <p className="max-w-2xl text-base leading-7 text-[#595d64] md:text-lg md:leading-8">{point.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1240px] gap-10 px-5 py-20 sm:px-6 md:py-28 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20 lg:px-8">
        <div><p className="text-sm font-semibold text-[#4668d8]">Common questions</p><h2 className="mt-5 text-3xl font-semibold tracking-[-0.04em] md:text-4xl">What merchants usually want to know.</h2></div>
        <div className="border-t border-[#d9d9d4]">
          {faq.map((item) => (
            <article key={item.question} className="border-b border-[#d9d9d4] py-7">
              <h3 className="text-lg font-semibold tracking-[-0.02em]">{item.question}</h3>
              <p className="mt-3 max-w-2xl leading-7 text-[#595d64]">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>
      <LandingFooter />
    </main>
  );
}
