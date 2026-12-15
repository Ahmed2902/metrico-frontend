import { SHOPIFY_INSTALL_URL } from "@/shared/config/shopify";
import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { CalculatorClient } from "./CalculatorClient";
import type { CalculatorDefinition } from "./calculators";
import { absoluteUrl, safeJsonLd } from "./seo";

export function CalculatorPage({ calculator }: { calculator: CalculatorDefinition }) {
  const path = `/tools/${calculator.slug}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebApplication", name: calculator.title, description: calculator.description, url: absoluteUrl(path), applicationCategory: "BusinessApplication", operatingSystem: "Web" },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Metrico", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Free tools", item: absoluteUrl("/tools") },
        { "@type": "ListItem", position: 3, name: calculator.title, item: absoluteUrl(path) },
      ] },
    ],
  };

  return <main className="lp-dark min-h-screen">
    <LandingNav />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
    <section className="mx-auto max-w-[1080px] px-5 pb-12 pt-16 sm:px-6 md:pb-16 md:pt-24">
      <nav aria-label="Breadcrumb" className="mb-9 text-sm text-[var(--lp-text-3)]"><Link href="/tools" className="hover:text-[var(--lp-text)]">Free tools</Link><span aria-hidden="true"> / </span><span className="text-[var(--lp-text-2)]">{calculator.title}</span></nav>
      <p className="text-sm font-semibold text-[var(--lp-accent)]">Free calculator</p>
      <h1 className="mt-6 max-w-5xl text-5xl leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">{calculator.title}</h1>
      <p className="mt-7 max-w-3xl text-lg leading-8 text-[var(--lp-text-2)] md:text-xl md:leading-9">{calculator.summary}</p>
    </section>
    <section className="mx-auto max-w-[1080px] px-5 pb-20 sm:px-6 md:pb-28"><CalculatorClient calculator={calculator} />
      <div className="mt-10 grid border-y border-[var(--lp-line)] md:grid-cols-2"><article className="py-7 md:pr-8"><h2 className="text-xl">What this calculator can tell you</h2><p className="mt-4 leading-7 text-[var(--lp-text-2)]">It calculates the formula from the values you enter. It does not verify that currencies, attribution semantics, product mappings, or cost inputs are compatible.</p></article><article className="border-t border-[var(--lp-line)] py-7 md:border-l md:border-t-0 md:pl-8"><h2 className="text-xl">What Metrico adds</h2><p className="mt-4 leading-7 text-[var(--lp-text-2)]">Metrico can apply the same question to synchronized Shopify and supported paid-media data while keeping the relevant account, currency, mapping, and inventory context available.</p></article></div>
      <div className="mt-9 flex flex-wrap gap-3"><Link href={SHOPIFY_INSTALL_URL} className="rounded-lg bg-[var(--lp-btn)] px-6 py-3 text-sm font-semibold !text-[#08090a]">Install on Shopify</Link><Link href="/guides" className="rounded-lg border border-[var(--lp-line)] bg-[var(--lp-surface)] px-6 py-3 text-sm font-semibold !text-[var(--lp-text)]">Read the guides</Link></div>
    </section>
    <LandingFooter />
  </main>;
}
