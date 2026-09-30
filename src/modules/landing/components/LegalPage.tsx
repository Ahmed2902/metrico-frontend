import type { ReactNode } from "react";
import Link from "next/link";
import { Brand } from "@/modules/shell/components/Brand";

const legalLinks = [
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
  ["Cookies", "/cookies"],
  ["Refunds", "/refund-policy"],
  ["Data processing", "/data-processing"],
  ["Subprocessors", "/subprocessors"],
  ["Data deletion", "/data-deletion"],
  ["Security", "/security"],
  ["Disclosure", "/responsible-disclosure"],
  ["Accessibility", "/accessibility"],
  ["Contact", "/contact"],
] as const;

export function LegalPage({
  eyebrow,
  title,
  intro,
  children,
  lastUpdated = "September 30, 2026",
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
  lastUpdated?: string;
}) {
  return (
    <main className="legal-page">
      <nav className="legal-nav" aria-label="Legal navigation">
        <Brand href="/" />
        <Link href="/">Back to Stride</Link>
      </nav>
      <article className="legal-content">
        <span>{eyebrow}</span>
        <h1>{title}</h1>
        <p>{intro}</p>
        <p className="text-sm text-zinc-500">Last updated: {lastUpdated}</p>
        <div className="legal-sections">{children}</div>
        <footer className="mt-14 border-t border-zinc-200 pt-8 dark:border-zinc-800">
          <h2 className="text-base font-semibold">Legal &amp; trust</h2>
          <nav className="mt-4 flex flex-wrap gap-x-5 gap-y-3" aria-label="Legal and trust pages">
            {legalLinks.map(([label, href]) => (
              <Link className="text-sm underline-offset-4 hover:underline" href={href} key={href}>
                {label}
              </Link>
            ))}
          </nav>
        </footer>
      </article>
    </main>
  );
}
