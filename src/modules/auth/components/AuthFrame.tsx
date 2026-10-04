import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/modules/shell/components/Brand";
import { launchFeatures } from "@/shared/config/features";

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
    <main className="stride-auth">
      <section className="stride-auth-visual" aria-label="Metrico product overview">
        <div className="stride-auth-top">
          <Brand tone="light" />
          <Link href="/">Back to product</Link>
        </div>

        <div className="stride-auth-story">
          <p className="stride-auth-story-eyebrow">Shopify + paid demand intelligence</p>
          <h2>Know what deserves more.</h2>
          <p className="stride-auth-story-copy">
            See commerce truth, inventory pressure, and paid demand in one operating workspace—without hiding where the evidence came from.
          </p>

          <div className="stride-auth-product" aria-hidden="true">
            <div className="stride-auth-product-bar">
              <span className="stride-auth-product-status">stride / operations</span>
              <span>Live workspace</span>
            </div>
            <div className="stride-auth-product-body">
              <div className="stride-auth-product-nav">
                <div className="stride-auth-product-wordmark">METRICO</div>
                <span className="is-active">Overview</span>
                <span>Inventory</span>
                <span>Products</span>
                <span>Ads</span>
              </div>
              <div className="stride-auth-product-main">
                <div className="stride-auth-product-heading">
                  <div>
                    <small>Commerce + paid demand</small>
                    <strong>Operating picture</strong>
                  </div>
                  <em>Synced now</em>
                </div>
                <div className="stride-auth-product-grid">
                  <div className="stride-auth-product-metric">
                    <small>Available</small>
                    <strong>911 units</strong>
                  </div>
                  <div className="stride-auth-product-metric">
                    <small>Sales · 30d</small>
                    <strong>$3,288</strong>
                  </div>
                  <div className="stride-auth-product-metric">
                    <small>Low stock</small>
                    <strong>5 levels</strong>
                  </div>
                </div>
                <div className="stride-auth-product-signal">
                  <div>
                    <small>Shopify</small>
                    <strong>Commerce truth</strong>
                  </div>
                  <i />
                  <div>
                    <small>{launchFeatures.tiktok ? "Meta + TikTok" : "Meta"}</small>
                    <strong>Paid-demand context</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="stride-auth-trust">
          <span><i /> Read-only provider access</span>
          <span><i /> Merchant-owned control</span>
        </div>
      </section>

      <section className="stride-auth-form-panel">
        <div className="stride-auth-mobile-brand"><Brand /></div>
        <div className="stride-auth-form-wrap">
          <header className="stride-auth-form-heading">
            <span className="auth-eyebrow">{eyebrow}</span>
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          <div className="stride-auth-form-content">{children}</div>
        </div>
        <footer className="stride-auth-form-footer">
          <span>Secure by design</span>
          <span aria-hidden="true">·</span>
          <span>Your provider data stays explicit</span>
        </footer>
      </section>
    </main>
  );
}
