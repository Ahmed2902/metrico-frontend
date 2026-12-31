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
    <main className="lp-site">
      <LandingNav />
      <article className="lp-doc">
        <p className="lp-doc-kicker">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="lp-doc-intro">{intro}</p>
        <p className="lp-doc-date">Last updated: {lastUpdated}</p>
        <div className="lp-doc-body">{children}</div>
        <footer className="lp-doc-more">
          <h2>Legal &amp; trust</h2>
          <nav aria-label="Legal and trust pages">{legalLinks.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}</nav>
        </footer>
      </article>
      <LandingFooter />
    </main>
  );
}
