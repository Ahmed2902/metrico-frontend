import { SHOPIFY_INSTALL_URL } from "@/shared/config/shopify";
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
      author: {
        "@type": "Organization",
        name: "Metrico",
        url: absoluteUrl("/"),
      },
      publisher: {
        "@type": "Organization",
        name: "Metrico",
        url: absoluteUrl("/"),
      },
      about: guide.keywords,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: absoluteUrl("/"),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Guides",
          item: absoluteUrl("/guides"),
        },
        {
          "@type": "ListItem",
          position: 3,
          name: guide.title,
          item: absoluteUrl(`/guides/${guide.slug}`),
        },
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
    <main className="min-h-screen bg-[#f7f6f2] text-[#24282d]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schemas) }}
      />
      <LandingNav />
      <aside className="mx-auto max-w-[1040px] px-6 py-5 text-sm" role="note">
        Archived educational resource: some examples describe a previous Metrico
        version. Current Metrico uses Shopify commerce data and does not connect
        advertising accounts.{" "}
        <Link href="/docs">Read current documentation.</Link>
      </aside>
      <article>
        <header className="border-b border-[#e5e5e1]">
          <div className="mx-auto max-w-[1040px] px-5 py-14 sm:px-6 md:py-20">
            <nav
              className="flex flex-wrap items-center gap-2 text-sm text-[#8a8d92]"
              aria-label="Breadcrumb"
            >
              <Link className="hover:text-[#24282d]" href="/">
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <Link className="hover:text-[#24282d]" href="/guides">
                Guides
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-[#595d64]" aria-current="page">
                {guide.category}
              </span>
            </nav>
            <div className="mt-10 max-w-4xl">
              <p className="text-sm font-semibold text-[#355cde]">
                {guide.category}
              </p>
              <h1 className="mt-5 text-5xl font-semibold leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">
                {guide.title}
              </h1>
              <p className="mt-7 max-w-3xl text-lg leading-8 text-[#595d64] md:text-xl">
                {guide.excerpt}
              </p>
              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#8a8d92]">
                <span>Metrico Editorial</span>
                <span>{guide.readingTime}</span>
                <time dateTime={guide.updated}>
                  Updated{" "}
                  {new Date(`${guide.updated}T00:00:00Z`).toLocaleDateString(
                    "en-US",
                    {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                      timeZone: "UTC",
                    },
                  )}
                </time>
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1040px] gap-12 px-5 py-14 sm:px-6 md:py-20 lg:grid-cols-[minmax(0,1fr)_230px]">
          <div className="min-w-0">
            {guide.sections.map((section, index) => (
              <section
                className={index ? "mt-14 border-t border-[#d9d9d4] pt-14" : ""}
                id={`section-${index + 1}`}
                key={section.heading}
              >
                <span className="text-xs font-semibold text-[#9a9ca1]">
                  0{index + 1}
                </span>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] md:text-4xl">
                  {section.heading}
                </h2>
                <div className="mt-6 space-y-5 text-[17px] leading-8 text-[#595d64]">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
                {section.formula ? (
                  <div className="mt-7 rounded-xl border border-[#d9d9d4] bg-white p-5 font-mono text-sm font-semibold">
                    {section.formula}
                  </div>
                ) : null}
                {section.bullets?.length ? (
                  <ul className="mt-7 grid gap-3 border-y border-[#d9d9d4] bg-white px-5 py-6">
                    {section.bullets.map((bullet) => (
                      <li
                        className="flex gap-3 text-sm leading-6 text-[#595d64]"
                        key={bullet}
                      >
                        <span
                          className="font-bold text-[#355cde]"
                          aria-hidden="true"
                        >
                          ✓
                        </span>
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}

            <section className="mt-16 border-t border-[#d9d9d4] pt-14">
              <p className="text-sm font-semibold text-[#355cde]">FAQ</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] md:text-4xl">
                Questions this guide should answer
              </h2>
              <div className="mt-7 divide-y divide-[#d9d9d4] border-y border-[#d9d9d4]">
                {guide.faqs.map((faq) => (
                  <details className="group py-6" key={faq.question}>
                    <summary className="flex cursor-pointer list-none justify-between gap-6 text-lg font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#355cde]">
                      <span>{faq.question}</span>
                      <span
                        className="text-[#9a9ca1] group-open:rotate-45"
                        aria-hidden="true"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-4 max-w-3xl pr-8 text-base leading-7 text-[#595d64]">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>

            {related.length ? (
              <section className="mt-16">
                <p className="text-sm font-semibold text-[#355cde]">
                  Related guides
                </p>
                <div className="mt-6 divide-y divide-[#d9d9d4] border-y border-[#d9d9d4]">
                  {related.map((item) => (
                    <Link
                      className="group grid gap-2 py-5 sm:grid-cols-[1fr_auto]"
                      href={`/guides/${item.slug}`}
                      key={item.slug}
                    >
                      <strong className="leading-snug group-hover:text-[#355cde]">
                        {item.title}
                      </strong>
                      <span className="text-sm text-[#8a8d92]">
                        {item.category}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="mt-16 rounded-[20px] bg-[#24282d] p-8 text-white md:p-10">
              <p className="text-sm font-semibold text-[#aebcf0]">
                Use it on your store
              </p>
              <h2 className="mt-4 text-3xl font-semibold tracking-[-0.04em]">
                Bring the same question into Metrico.
              </h2>
              <p className="mt-4 max-w-2xl leading-7 text-white/65">
                Connect Shopify and supported ad channels, then review products
                and paid-media performance without rebuilding the same context
                in spreadsheets.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  className="rounded-lg bg-white px-6 py-3 text-sm font-semibold !text-[#24282d]"
                  href={SHOPIFY_INSTALL_URL}
                >
                  Install on Shopify
                </Link>
                <Link
                  className="rounded-lg border border-white/20 px-6 py-3 text-sm font-semibold !text-white"
                  href="/features"
                >
                  Explore Metrico
                </Link>
              </div>
            </section>
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-28 border-l border-[#d9d9d4] pl-5">
              <span className="text-xs font-semibold text-[#8a8d92]">
                In this guide
              </span>
              <nav className="mt-4 grid gap-3" aria-label="Article sections">
                {guide.sections.map((section, index) => (
                  <a
                    className="text-sm leading-5 text-[#595d64] hover:text-[#24282d]"
                    href={`#section-${index + 1}`}
                    key={section.heading}
                  >
                    {section.heading}
                  </a>
                ))}
              </nav>
              <Link
                className="mt-6 block border-t border-[#d9d9d4] pt-5 text-sm font-semibold text-[#355cde]"
                href="/guides"
              >
                Browse all guides →
              </Link>
            </div>
          </aside>
        </div>
      </article>
      <LandingFooter />
    </main>
  );
}
