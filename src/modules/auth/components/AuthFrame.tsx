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
          <Link href="/">Back to Stride</Link>
        </div>
        <div className="auth-story-copy">
          <span>AI commerce intelligence</span>
          <h2>Know what deserves more.</h2>
          <p>Bring Shopify commerce truth and paid-demand context into one operating picture. Stride keeps provider data explicit and merchant control intact.</p>
        </div>
        <div className="auth-signal-card" aria-hidden="true">
          <div><span>SHOPIFY TRUTH</span><strong>37 units</strong><small>Inventory · orders · refunds</small></div>
          <i />
          <div><span>PAID DEMAND</span><strong>Meta + TikTok</strong><small>Campaigns · ads · performance</small></div>
        </div>
        <div className="auth-story-footer">
          <span>Read-only integrations</span>
          <span>Provider truth preserved</span>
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
