import type { ReactNode } from "react";
import Link from "next/link";
import { LandingFooter } from "./LandingFooter";
import { LandingNav } from "./LandingNav";

const legalLinks = [
  ["Privacy", "/privacy"], ["Terms", "/terms"], ["Cookies", "/cookies"], ["Refunds", "/refund-policy"],
  ["Data processing", "/data-processing"], ["Subprocessors", "/subprocessors"], ["Data deletion", "/data-deletion"],
  ["Security", "/security"], ["Disclosure", "/responsible-disclosure"], ["Accessibility", "/accessibility"], ["Contact", "/contact"],
] as const;

export function LegalPage({ eyebrow, title, intro, children, lastUpdated = "September 30, 2026" }: { eyebrow: string; title: string; intro: string; children: ReactNode; lastUpdated?: string }) {
  return (
    <main className="lp-dark min-h-screen">
      <LandingNav />
      <article className="mx-auto max-w-[900px] px-5 py-16 sm:px-6 md:py-24">
        <p className="text-sm font-semibold text-[var(--lp-accent)]">{eyebrow}</p>
        <h1 className="mt-6 text-5xl font-semibold leading-[0.98] tracking-[-0.055em] sm:text-6xl">{title}</h1>
        <p className="mt-7 max-w-3xl text-lg leading-8 text-[var(--lp-text-2)]">{intro}</p>
        <p className="mt-4 text-sm text-[var(--lp-text-3)]">Last updated: {lastUpdated}</p>
        <div className="legal-sections mt-12 space-y-10 border-t border-[var(--lp-line)] pt-10 [&_a]:font-medium [&_a]:text-[var(--lp-accent)] [&_a]:underline-offset-4 hover:[&_a]:underline [&_h2]:mt-12 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-[-0.03em] [&_h3]:mt-8 [&_h3]:text-lg [&_h3]:font-semibold [&_li]:leading-7 [&_p]:leading-8 [&_p]:text-[var(--lp-text-2)] [&_ul]:space-y-2">{children}</div>
        <footer className="mt-16 border-t border-[var(--lp-line)] pt-8">
          <h2 className="text-base font-semibold">Legal &amp; trust</h2>
          <nav className="mt-4 flex flex-wrap gap-x-5 gap-y-3" aria-label="Legal and trust pages">
            {legalLinks.map(([label, href]) => <Link className="text-sm text-[var(--lp-text-2)] underline-offset-4 hover:text-[var(--lp-text)] hover:underline" href={href} key={href}>{label}</Link>)}
          </nav>
        </footer>
      </article>
      <LandingFooter />
    </main>
  );
}
