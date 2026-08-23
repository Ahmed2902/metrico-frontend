import type { ReactNode } from "react";
import { Brand } from "@/modules/shell/components/Brand";

export function LegalPage({ eyebrow, title, intro, children, callout }: { eyebrow: string; title: string; intro: string; children: ReactNode; callout?: ReactNode }) {
  return (
    <main className="legal-page">
      <nav className="legal-nav" aria-label="Legal navigation">
        <Brand href="/" />
        <a href="/">Back to Northstar</a>
      </nav>
      <article className="legal-content">
        <span>{eyebrow}</span>
        <h1>{title}</h1>
        <p>{intro}</p>
        <div className="legal-sections">{children}</div>
        {callout ? <div className="legal-callout">{callout}</div> : null}
      </article>
    </main>
  );
}
