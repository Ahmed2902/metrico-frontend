import { SHOPIFY_INSTALL_URL } from "@/shared/config/shopify";
import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { absoluteUrl, safeJsonLd } from "./seo";
import type { MarketingPage } from "./content";

type Props = { page: MarketingPage; path: string; parentLabel?: string; parentHref?: string };

export function PublicMarketingPage({ page, path, parentLabel = "Metrico", parentHref = "/" }: Props) {
  const faq = page.faqs ?? [
    { question: `What should I know about ${page.title.replace(/\.$/, "").toLowerCase()}?`, answer: page.summary },
    { question: "How does this fit into Metrico?", answer: "Metrico connects Shopify with supported advertising channels so merchants can review commerce and paid-media performance in one product." },
    { question: "Does Metrico automatically change campaigns?", answer: "No. Metrico provides analysis and recommendations for merchant review; campaign changes remain under merchant control." },
  ];

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", name: page.title, description: page.description, url: absoluteUrl(path), isPartOf: { "@type": "WebSite", name: "Metrico", url: absoluteUrl("/") } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Metrico", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: parentLabel, item: absoluteUrl(parentHref) },
        { "@type": "ListItem", position: 3, name: page.title, item: absoluteUrl(path) },
      ] },
      { "@type": "FAQPage", mainEntity: faq.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })) },
    ],
  };

  return (
    <main className="lp-dark min-h-screen">
      <LandingNav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <section className="mx-auto max-w-[1240px] px-5 pb-20 pt-14 sm:px-6 md:pb-24 md:pt-20 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-8 text-sm text-[var(--lp-text-3)]"><Link className="hover:text-[var(--lp-text)]" href={parentHref}>{parentLabel}</Link><span aria-hidden="true"> / </span><span className="text-[var(--lp-text-2)]">{page.eyebrow}</span></nav>
        <p className="text-sm font-semibold text-[var(--lp-accent)]">{page.eyebrow}</p>
        <h1 className="mt-5 max-w-4xl text-4xl font-bold leading-[1.02] tracking-[-0.045em] sm:text-5xl md:text-6xl">{page.title}</h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-[var(--lp-text-2)] md:text-xl md:leading-9">{page.summary}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={SHOPIFY_INSTALL_URL} className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--lp-btn)] px-6 text-sm font-semibold !text-[#08090a] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lp-accent)] focus-visible:ring-offset-2">Install on Shopify</Link>
          <Link href="/pricing" className="inline-flex min-h-12 items-center justify-center rounded-full border border-[var(--lp-line)] bg-[var(--lp-surface)] px-6 text-sm font-semibold !text-[var(--lp-text)] transition-colors hover:bg-[var(--lp-raised)]">See pricing</Link>
        </div>
      </section>

      <section className="border-y border-[var(--lp-line)] bg-[var(--lp-surface)]">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-6 lg:px-8">
          {page.points.map((point, index) => (
            <article key={point.title} className="grid gap-4 border-b border-[var(--lp-line)] py-8 last:border-b-0 md:grid-cols-[64px_0.8fr_1.2fr] md:gap-8 md:py-10">
              <span className="text-sm font-semibold text-[var(--lp-text-3)]">0{index + 1}</span>
              <h2 className="text-2xl font-semibold tracking-[-0.025em]">{point.title}</h2>
              <p className="max-w-2xl text-base leading-7 text-[var(--lp-text-2)] md:text-lg md:leading-8">{point.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1240px] gap-10 px-5 py-20 sm:px-6 md:py-24 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20 lg:px-8">
        <div><p className="text-sm font-semibold text-[var(--lp-accent)]">Common questions</p><h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] md:text-4xl">What merchants usually want to know.</h2></div>
        <div className="border-t border-[var(--lp-line)]">
          {faq.map((item) => (
            <article key={item.question} className="border-b border-[var(--lp-line)] py-7">
              <h3 className="text-lg font-semibold tracking-[-0.02em]">{item.question}</h3>
              <p className="mt-3 max-w-2xl leading-7 text-[var(--lp-text-2)]">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>
      <LandingFooter />
    </main>
  );
}
