import { SHOPIFY_INSTALL_URL } from "@/shared/config/shopify";
import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { absoluteUrl, safeJsonLd } from "./seo";
import type { ResourcePage } from "./resources";

export function ResourceDetailPage({
  page,
  path,
  parentLabel,
  parentHref,
}: {
  page: ResourcePage;
  path: string;
  parentLabel: string;
  parentHref: string;
}) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: page.title,
        description: page.description,
        url: absoluteUrl(path),
        isPartOf: {
          "@type": "WebSite",
          name: "Metrico",
          url: absoluteUrl("/"),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Metrico",
            item: absoluteUrl("/"),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: parentLabel,
            item: absoluteUrl(parentHref),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: page.title,
            item: absoluteUrl(path),
          },
        ],
      },
    ],
  };

  return (
    <main className="public-site min-h-screen bg-[#f7f6f2] text-[#24282d]">
      <LandingNav />
      <aside className="mx-auto max-w-[1040px] px-6 py-5 text-sm" role="note">
        Archived educational resource: some examples describe a previous Metrico
        version. Current Metrico uses Shopify commerce data and does not connect
        advertising accounts.{" "}
        <Link href="/docs">Read current documentation.</Link>
      </aside>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <section className="mx-auto max-w-[1080px] px-5 pb-14 pt-16 sm:px-6 md:pb-20 md:pt-24">
        <nav aria-label="Breadcrumb" className="mb-9 text-sm text-[#8a8d92]">
          <Link className="hover:text-[#24282d]" href={parentHref}>
            {parentLabel}
          </Link>
          <span aria-hidden="true"> / </span>
          <span className="text-[#595d64]">{page.eyebrow}</span>
        </nav>
        <p className="text-sm font-semibold text-[#355cde]">{page.eyebrow}</p>
        <h1 className="mt-6 max-w-5xl text-5xl leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">
          {page.title}
        </h1>
        <p className="mt-7 max-w-3xl text-lg leading-8 text-[#595d64] md:text-xl md:leading-9">
          {page.summary}
        </p>
      </section>

      <section className="border-y border-[#e5e5e1] bg-white">
        <div className="mx-auto max-w-[1080px] px-5 sm:px-6">
          {page.points.map((point, index) => (
            <article
              key={point.title}
              className="grid gap-4 border-b border-[#e5e5e1] py-8 last:border-b-0 md:grid-cols-[64px_.8fr_1.2fr] md:gap-8 md:py-10"
            >
              <span className="text-sm font-semibold text-[#9a9ca1]">
                0{index + 1}
              </span>
              <h2 className="text-2xl tracking-[-0.03em]">{point.title}</h2>
              <p className="text-base leading-7 text-[#595d64]">{point.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[920px] px-5 py-16 sm:px-6 md:py-24">
        <div className="space-y-14">
          {page.sections.map((section, index) => (
            <section
              key={section.title}
              className="scroll-mt-24 border-t border-[#d9d9d4] pt-10 first:border-0 first:pt-0"
            >
              <div className="grid gap-5 md:grid-cols-[56px_1fr]">
                <span className="font-mono text-xs text-[#9a9ca1]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <h2 className="text-3xl tracking-[-0.04em]">
                    {section.title}
                  </h2>
                  <p className="mt-4 max-w-3xl leading-8 text-[#595d64]">
                    {section.intro}
                  </p>
                  <ul className="mt-7 divide-y divide-[#e5e5e1] border-y border-[#e5e5e1]">
                    {section.bullets.map((item) => (
                      <li
                        key={item}
                        className="flex gap-3 py-4 leading-7 text-[#42454a]"
                      >
                        <span
                          className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#355cde]"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          ))}
        </div>
        <aside className="mt-20 rounded-[20px] bg-[#24282d] p-7 text-white md:p-9">
          <p className="text-sm font-semibold text-[#aebcf0]">
            Use it on your store
          </p>
          <h2 className="mt-4 text-3xl tracking-[-0.04em]">
            Turn the framework into a Metrico review.
          </h2>
          <p className="mt-4 max-w-2xl leading-7 text-white/65">
            Templates and checklists structure the question. Current Metrico
            investigates Shopify commerce data. Advertising connections
            described in older examples are retired.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href={SHOPIFY_INSTALL_URL}
              className="rounded-lg bg-white px-6 py-3 text-sm font-semibold !text-[#24282d]"
            >
              Install on Shopify
            </Link>
            <Link
              href="/pricing"
              className="rounded-lg border border-white/20 px-6 py-3 text-sm font-semibold !text-white"
            >
              See pricing
            </Link>
          </div>
        </aside>
      </section>
      <LandingFooter />
    </main>
  );
}
