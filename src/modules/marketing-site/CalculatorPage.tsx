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
        { "@type": "ListItem", position: 1, name: "Stride", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Free tools", item: absoluteUrl("/tools") },
        { "@type": "ListItem", position: 3, name: calculator.title, item: absoluteUrl(path) },
      ] },
    ],
  };

  return <main className="min-h-screen bg-[#09090b] text-white">
    <LandingNav />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
    <section className="mx-auto max-w-[1180px] px-6 pb-14 pt-20 md:pb-20 md:pt-28 lg:px-9">
      <nav aria-label="Breadcrumb" className="mb-8 text-sm text-zinc-500"><Link href="/tools" className="hover:text-white">Free tools</Link><span aria-hidden="true"> / </span><span className="text-zinc-300">{calculator.title}</span></nav>
      <span className="inline-flex rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">Free calculator</span>
      <h1 className="mt-7 max-w-5xl text-5xl font-bold leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">{calculator.title}</h1>
      <p className="mt-7 max-w-3xl text-lg leading-8 text-zinc-400 md:text-xl">{calculator.summary}</p>
    </section>
    <section className="mx-auto max-w-[1180px] px-6 pb-20 lg:px-9"><CalculatorClient calculator={calculator} />
      <div className="mt-10 grid gap-4 md:grid-cols-2"><article className="rounded-[24px] border border-white/10 bg-white/[0.025] p-7"><h2 className="text-xl font-semibold">What this calculator can tell you</h2><p className="mt-4 leading-7 text-zinc-400">It calculates the formula from the values you enter. It does not verify that currencies, attribution semantics, product mappings, or cost inputs are compatible.</p></article><article className="rounded-[24px] border border-white/10 bg-white/[0.025] p-7"><h2 className="text-xl font-semibold">What Stride adds</h2><p className="mt-4 leading-7 text-zinc-400">Stride can apply the same decision logic to synchronized Shopify and paid-media evidence while preserving source, account, currency, mapping, inventory, and freshness boundaries.</p></article></div>
      <div className="mt-10 flex flex-wrap gap-3"><Link href="/install" className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#09090b]">Start 14-day Pro trial</Link><Link href="/guides" className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold">Read the guides</Link></div>
    </section>
    <LandingFooter />
  </main>;
}
