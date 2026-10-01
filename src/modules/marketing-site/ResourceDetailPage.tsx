import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { absoluteUrl, safeJsonLd } from "./seo";
import type { ResourcePage } from "./resources";

export function ResourceDetailPage({ page, path, parentLabel, parentHref }: { page: ResourcePage; path: string; parentLabel: string; parentHref: string }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", name: page.title, description: page.description, url: absoluteUrl(path), isPartOf: { "@type": "WebSite", name: "Stride", url: absoluteUrl("/") } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Stride", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: parentLabel, item: absoluteUrl(parentHref) },
        { "@type": "ListItem", position: 3, name: page.title, item: absoluteUrl(path) },
      ] },
    ],
  };

  return <main className="min-h-screen bg-[#09090b] text-white">
    <LandingNav />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
    <section className="mx-auto max-w-[1180px] px-6 pb-16 pt-20 md:pb-24 md:pt-28 lg:px-9">
      <nav aria-label="Breadcrumb" className="mb-8 text-sm text-zinc-500"><Link className="hover:text-white" href={parentHref}>{parentLabel}</Link><span aria-hidden="true"> / </span><span className="text-zinc-300">{page.eyebrow}</span></nav>
      <span className="inline-flex rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">{page.eyebrow}</span>
      <h1 className="mt-7 max-w-5xl text-5xl font-bold leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">{page.title}</h1>
      <p className="mt-7 max-w-3xl text-lg leading-8 text-zinc-400 md:text-xl">{page.summary}</p>
    </section>

    <section className="border-y border-white/10 bg-[#0d0d0f]"><div className="mx-auto grid max-w-[1180px] gap-px bg-white/10 md:grid-cols-3">
      {page.points.map((point) => <article key={point.title} className="bg-[#0d0d0f] p-8 md:p-10"><h2 className="text-xl font-semibold tracking-[-0.02em]">{point.title}</h2><p className="mt-4 text-base leading-7 text-zinc-400">{point.body}</p></article>)}
    </div></section>

    <section className="mx-auto max-w-[920px] px-6 py-20 md:py-28">
      <div className="space-y-14">
        {page.sections.map((section, index) => <section key={section.title} className="scroll-mt-24">
          <div className="flex gap-5"><span className="mt-1 font-mono text-xs text-zinc-600">{String(index + 1).padStart(2, "0")}</span><div className="min-w-0 flex-1"><h2 className="text-3xl font-bold tracking-[-0.04em]">{section.title}</h2><p className="mt-4 max-w-3xl leading-7 text-zinc-400">{section.intro}</p>
            <ul className="mt-7 divide-y divide-white/10 border-y border-white/10">{section.bullets.map((item) => <li key={item} className="flex gap-3 py-4 leading-7 text-zinc-300"><span className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#8fa89d]" aria-hidden="true" /><span>{item}</span></li>)}</ul>
          </div></div>
        </section>)}
      </div>
      <aside className="mt-20 rounded-[28px] border border-white/10 bg-white/[0.025] p-7 md:p-9"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Use the live evidence</span><h2 className="mt-4 text-3xl font-bold tracking-[-0.04em]">Turn the framework into a Stride investigation.</h2><p className="mt-4 max-w-2xl leading-7 text-zinc-400">Templates and checklists help structure the question. Stride connects the live Shopify, paid-media, inventory, storefront, mapping, and recommendation evidence needed to answer it for your store.</p><div className="mt-7 flex flex-wrap gap-3"><Link href="/install" className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#09090b]">Start 14-day Pro trial</Link><Link href="/pricing" className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold">See pricing</Link></div></aside>
    </section>
    <LandingFooter />
  </main>;
}
