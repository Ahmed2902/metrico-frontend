"use client";

import { useState } from "react";
import { Brand } from "@/modules/shell/components/Brand";
import { NavIcon } from "@/modules/shell/components/NavIcon";
import { navGroups } from "@/modules/shell/navigation";
import { trackLandingEvent } from "../analytics";

const recommendations = [
  {
    title: "Reduce paid pressure on Cloud Runner / Black",
    detail: "Preview scenario: forecast inventory ends before replenishment arrives.",
    action: "−18%",
    tone: "reduce",
  },
  {
    title: "Scale Trail Pro / Sand",
    detail: "Preview scenario: healthy inventory runway supports more demand.",
    action: "+14%",
    tone: "scale",
  },
  {
    title: "Hold Performance Cap campaign",
    detail: "Preview scenario: paid pressure and inventory remain balanced.",
    action: "HOLD",
    tone: "hold",
  },
] as const;

export function ProductShowcase() {
  const [selected, setSelected] = useState<number | null>(0);

  const review = (index: number) => {
    setSelected((current) => (current === index ? null : index));
    trackLandingEvent("product_demo_review_click", { recommendation: index + 1 });
  };

  return (
    <section id="product" className="product-section">
      <div className="container-landing landing-split-heading product-heading">
        <div>
          <p className="landing-kicker landing-kicker-green"><i /> Built where merchants already work</p>
          <h2>Complex decisions.<br /><span>Quiet interface.</span></h2>
        </div>
        <p>The sample below reuses Northstar&apos;s real workspace navigation model and Shopify-first product language. Live operating surfaces stay separate from clearly labeled forecast and recommendation previews.</p>
      </div>

      <div className="container-landing product-demo-wrap">
        <div className="product-demo" aria-label="Northstar production workspace preview using sample merchant data">
          <aside className="product-demo-sidebar">
            <div className="product-demo-brand-row"><Brand href="#top" /><span>BETA</span></div>
            <div className="product-demo-store">
              <small>SAMPLE WORKSPACE</small>
              <strong>Threshold Footwear</strong>
              <span>threshold-footwear.myshopify.com</span>
            </div>
            <nav aria-label="Northstar workspace preview navigation">
              {navGroups.map((group) => (
                <div className="product-demo-nav-group" key={group.label}>
                  <span>{group.label}</span>
                  {group.items.map((item) => (
                    <div className={item.label === "Overview" ? "is-active" : ""} key={item.href}>
                      <NavIcon name={item.icon} />
                      <b>{item.label}</b>
                      {item.meta ? <small>{item.meta}</small> : null}
                    </div>
                  ))}
                </div>
              ))}
            </nav>
            <div className="product-demo-health">
              <span><i className="is-live" /> Shopify <b>Provider live</b></span>
              <span><i /> Meta <b>Not connected</b></span>
            </div>
          </aside>

          <div className="product-demo-workspace">
            <div className="product-demo-topbar">
              <div><span>Threshold Footwear · sample data</span><strong>Commerce workspace</strong></div>
              <div className="product-demo-sync"><i /> Shopify source supported</div>
            </div>

            <main className="product-demo-main">
              <header className="product-demo-page-head">
                <div>
                  <span>OVERVIEW · SAMPLE DATA</span>
                  <h3>Inventory first. Intelligence second.</h3>
                  <p>Northstar keeps Shopify operating truth visible before future Meta or recommendation layers are enabled.</p>
                </div>
                <span className="product-demo-mode">Shopify source live · Meta preview</span>
              </header>

              <div className="product-demo-metrics">
                <article><span>PRODUCTS</span><strong>248</strong><small>sample synced catalog</small></article>
                <article><span>LOW / OUT OF STOCK</span><strong>14</strong><small>sample tracked levels</small></article>
                <article><span>INCOMING QUANTITY</span><strong>72</strong><small>sample Shopify units</small></article>
              </div>

              <section className="product-demo-rail-card">
                <div><strong>Northstar reasoning rail</strong><span>Data → forecast → risk → action</span></div>
                <div className="product-demo-rail" aria-hidden="true"><i className="is-active" /><i /><i /><i /></div>
                <span>Forecast and recommendation stages are preview layers.</span>
              </section>

              <div className="product-demo-grid">
                <section className="product-demo-card product-demo-list">
                  <div className="product-demo-card-head"><div><span>RECOMMENDATION PREVIEW</span><strong>What the combined layer will surface</strong></div><span className="status-chip status-chip-preview">Preview</span></div>
                  {recommendations.map((item, index) => (
                    <div className={`product-demo-row is-${item.tone}`} key={item.title}>
                      <span className="product-demo-row-mark">{item.tone === "scale" ? "↑" : item.tone === "reduce" ? "↓" : "→"}</span>
                      <div><strong>{item.title}</strong><small>{item.detail}</small></div>
                      <span className="product-demo-action"><small>PREVIEW</small><strong>{item.action}</strong></span>
                      <button type="button" aria-expanded={selected === index} onClick={() => review(index)}>{selected === index ? "Close" : "Review"} <span aria-hidden="true">→</span></button>
                      {selected === index ? <RecommendationReasoning action={item.action} /> : null}
                    </div>
                  ))}
                </section>

                <aside className="product-demo-card product-demo-signal">
                  <div className="product-demo-card-head"><div><span>SHOPIFY SOURCE · SAMPLE</span><strong>Cloud Runner</strong></div><span className="status-chip status-chip-live">Source live</span></div>
                  <div className="product-demo-stock-number"><strong>186</strong><span>sample available units</span></div>
                  <div className="product-demo-bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></div>
                  <dl>
                    <div><dt>30d net units</dt><dd>128</dd></div>
                    <div><dt>On hand</dt><dd>214</dd></div>
                    <div><dt>Incoming</dt><dd>72</dd></div>
                  </dl>
                </aside>
              </div>
            </main>
          </div>
        </div>
        <p className="product-demo-note">Sample merchant data shown for demonstration. The workspace navigation mirrors the production application; forecast, Meta, and recommendation outputs remain explicitly previewed until their corresponding product layers are live.</p>
      </div>
    </section>
  );
}

function RecommendationReasoning({ action }: { action: string }) {
  return (
    <div className="product-demo-reasoning">
      <div><span>PREVIEW REASONING</span><strong>{action === "HOLD" ? "Signals remain balanced" : "Inventory runway and paid pressure diverge"}</strong></div>
      <dl>
        <div><dt>Sample inventory</dt><dd>186 units</dd></div>
        <div><dt>Forecast demand</dt><dd>+17% preview</dd></div>
        <div><dt>Projected stockout</dt><dd>6.8 days preview</dd></div>
        <div><dt>Replenishment</dt><dd>11 days preview</dd></div>
      </dl>
      <p>This reasoning is illustrative until Meta mapping, forecasting, and the recommendation engine are enabled for the merchant.</p>
    </div>
  );
}
