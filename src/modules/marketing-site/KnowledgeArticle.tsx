import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { absoluteUrl, safeJsonLd } from "./seo";
import type { KnowledgePage } from "./knowledge";

type Props = { page: KnowledgePage; path: string; kind: "Guide" | "Glossary" };

export function KnowledgeArticle({ page, path, kind }: Props) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Article", headline: page.title, description: page.description, mainEntityOfPage: absoluteUrl(path), author: { "@type": "Organization", name: "Stride" }, publisher: { "@type": "Organization", name: "Stride", url: absoluteUrl("/") } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Stride", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: kind === "Guide" ? "Guides" : "Glossary", item: absoluteUrl(kind === "Guide" ? "/guides" : "/glossary") },
        { "@type": "ListItem", position: 3, name: page.title, item: absoluteUrl(path) },
      ] },
    ],
  };

  return <main className="min-h-screen bg-[#09090b] text-white"><LandingNav />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
    <article className="mx-auto max-w-[980px] px-6 py-20 md:py-28 lg:px-9">
      <nav className="text-sm text-zinc-500" aria-label="Breadcrumb"><a className="hover:text-white" href={kind === "Guide" ? "/guides" : "/glossary"}>{kind === "Guide" ? "Guides" : "Glossary"}</a><span aria-hidden="true"> / </span><span>{kind}</span></nav>
      <span className="mt-8 inline-flex rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">{kind}</span>
      <h1 className="mt-7 text-5xl font-bold leading-[1.02] tracking-[-0.055em] sm:text-6xl">{page.title}</h1>
      <p className="mt-7 text-xl leading-9 text-zinc-300">{page.answer}</p>
      <div className="mt-12 border-y border-white/10 py-8"><strong className="text-sm uppercase tracking-[0.12em] text-zinc-500">Short answer</strong><p className="mt-3 text-lg leading-8 text-zinc-300">{page.answer}</p></div>
      <div className="mt-14 space-y-12">{page.sections.map((section) => <section key={section.heading}><h2 className="text-3xl font-bold tracking-[-0.035em]">{section.heading}</h2><p className="mt-4 text-lg leading-8 text-zinc-400">{section.body}</p></section>)}</div>
      <aside className="mt-16 rounded-[28px] border border-white/10 bg-white/[0.025] p-7"><h2 className="text-xl font-semibold">How this connects to Stride</h2><p className="mt-3 leading-7 text-zinc-400">Stride connects Shopify commerce truth with provider-attributed paid-media evidence, first-party storefront behavior, and product or inventory context while preserving source and availability boundaries.</p><div className="mt-6 flex flex-wrap gap-3"><a href="/features" className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/[0.05]">Explore features</a><a href="/signup" className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#09090b]">Get started</a></div></aside>
    </article><LandingFooter /></main>;
}
