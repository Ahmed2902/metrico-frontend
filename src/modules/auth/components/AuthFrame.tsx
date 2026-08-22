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
          <span>Shopify + Meta intelligence</span>
          <h2>One workspace for supply, demand, and the decision between them.</h2>
          <p>Start with Shopify inventory and commerce truth. Paid-demand context joins after Meta is connected.</p>
        </div>
        <div className="auth-signal-card" aria-hidden="true">
          <div><span>SHOPIFY</span><strong>37 units</strong><small>Black hoodie · all sizes</small></div>
          <i />
          <div><span>DECISION LAYER</span><strong>Inventory first</strong><small>Demand context follows</small></div>
        </div>
        <div className="auth-story-footer">
          <span>Read-only V1</span>
          <span>Evidence-backed decisions</span>
          <span>Merchant-owned data</span>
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
