import type { ReactNode } from "react";
import Link from "next/link";
import { Brand } from "@/modules/shell/components/Brand";

export function LegalPage({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro: string; children: ReactNode }) {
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
        <div className="legal-sections">{children}</div>
      </article>
    </main>
  );
}
