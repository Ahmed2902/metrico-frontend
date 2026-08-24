import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/modules/shell/components/Brand";

export function AuthFrame({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="Product summary">
        <div className="auth-story-top">
          <Brand />
          <Link href="/">Back to product</Link>
        </div>
        <div className="auth-story-copy">
          <span>Shopify + Meta + TikTok intelligence</span>
          <h2>One workspace for supply, demand, and the decision between them.</h2>
          <p>Shopify supplies commerce truth. Meta and TikTok add paid-demand context only where product mapping evidence supports it.</p>
        </div>
        <div className="auth-signal-card" aria-hidden="true">
          <div><span>SHOPIFY</span><strong>37 units</strong><small>Black hoodie · all sizes</small></div>
          <i />
          <div><span>DECISION LAYER</span><strong>Read the evidence</strong><small>Scale, hold, reduce, pause, or test</small></div>
        </div>
        <div className="auth-story-footer">
          <span>Read-only V1</span>
          <span>Evidence-backed decisions</span>
          <span>Merchant-owned control</span>
        </div>
      </section>

      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <span className="auth-eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p className="auth-description">{description}</p>
          {children}
        </div>
      </section>
    </main>
  );
}
