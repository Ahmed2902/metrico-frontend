"use client";

import { useState } from "react";
import { Brand } from "@/modules/shell/components/Brand";
import { NavIcon } from "@/modules/shell/components/NavIcon";
import { navGroups } from "@/modules/shell/navigation";
import { trackLandingEvent } from "../analytics";

const priorities = [
  {
    title: "Reallocate budget away from Cloud Runner",
    detail: "Campaign efficiency is strong, but inventory runway is the limiting factor.",
    action: "REDUCE 18%",
    tone: "reduce",
    reason: "Keep UGC Hook 03 active; move incremental spend toward Trail Pro while Cloud Runner waits for replenishment.",
  },
  {
    title: "Scale Trail Pro prospecting",
    detail: "Healthy coverage and stable conversion signal support a controlled increase.",
    action: "SCALE 14%",
    tone: "scale",
    reason: "28 days of projected cover, stable purchase signal, and high-confidence product mapping leave room for more paid demand.",
  },
  {
    title: "Refresh Product Demo 07",
    detail: "Frequency is rising while CTR and video completion decline.",
    action: "CREATIVE",
    tone: "hold",
    reason: "The product can support demand, but the creative is showing fatigue. Test a new hook before adding budget.",
  },
] as const;

export function ProductShowcase() {
  const [selected, setSelected] = useState<number | null>(0);

  const review = (index: number) => {
    setSelected((current) => (current === index ? null : index));
    trackLandingEvent("product_demo_review_click", { priority: index + 1 });
  };

  return (
    <section className="product-section nl-product-section" data-track-view="product_workspace_view">
      <div className="container-landing landing-split-heading product-heading">
        <div>
          <p className="landing-kicker landing-kicker-green"><i /> One workspace, not another reporting tab</p>
          <h2>See what needs attention.<br /><span>Then see why.</span></h2>
        </div>
        <p>Northstar&apos;s workspace keeps store operations, advertising evidence, and recommendations in the same product language. The interface should make complex reasoning inspectable without making the merchant read the model.</p>
      </div>

      <div className="container-landing product-demo-wrap">
        <div className="product-demo" aria-label="Northstar workspace preview using illustrative merchant data">
          <aside className="product-demo-sidebar">
            <div className="product-demo-brand-row"><Brand href="#top" /><span>BETA</span></div>
            <div className="product-demo-store">
              <small>WORKSPACE</small>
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
            <div className="product-demo-health nl-product-health">
              <span><i className="is-live" /> Shopify <b>Connected</b></span>
              <span><i className="is-live" /> Meta <b>Beta data layer</b></span>
              <span><i /> TikTok <b>Coming next</b></span>
            </div>
          </aside>

          <div className="product-demo-workspace">
            <div className="product-demo-topbar">
              <div><span>Threshold Footwear · illustrative data</span><strong>Decision workspace</strong></div>
              <div className="product-demo-sync"><i /> Sources synchronized</div>
            </div>

            <main className="product-demo-main">
              <header className="product-demo-page-head">
                <div>
                  <span>OVERVIEW · DAILY PRIORITIES</span>
                  <h3>Three things deserve attention today.</h3>
                  <p>Not every alert is an inventory alert. Northstar separates allocation, campaign, creative, and store constraints so the merchant knows what kind of problem they are looking at.</p>
                </div>
                <span className="product-demo-mode">Explainable · read-only by default</span>
              </header>

              <div className="product-demo-metrics nl-product-metrics">
                <article><span>PAID SPEND · 7D</span><strong>EGP 82.4K</strong><small>Meta connected accounts</small></article>
                <article><span>REVENUE · 7D</span><strong>EGP 326K</strong><small>Shopify net revenue</small></article>
                <article><span>PRODUCTS AT RISK</span><strong>14</strong><small>inventory / demand conflicts</small></article>
              </div>

              <section className="product-demo-rail-card nl-product-rail-card">
                <div><strong>Decision context</strong><span>Commerce → advertising → forecast → risk → action</span></div>
                <div className="product-demo-rail" aria-hidden="true"><i className="is-active" /><i className="is-active" /><i className="is-active" /><i className="is-active" /></div>
                <span>Every action stays tied to the evidence that produced it.</span>
              </section>

              <div className="product-demo-grid nl-product-grid">
                <section className="product-demo-card product-demo-list">
                  <div className="product-demo-card-head"><div><span>PRIORITIES</span><strong>What deserves a decision</strong></div><span className="status-chip status-chip-preview">Illustrative</span></div>
                  {priorities.map((item, index) => (
                    <div className={`product-demo-row is-${item.tone}`} key={item.title}>
                      <span className="product-demo-row-mark">{item.tone === "scale" ? "↑" : item.tone === "reduce" ? "↓" : "◇"}</span>
                      <div><strong>{item.title}</strong><small>{item.detail}</small></div>
                      <span className="product-demo-action"><small>NEXT MOVE</small><strong>{item.action}</strong></span>
                      <button type="button" aria-expanded={selected === index} onClick={() => review(index)}>{selected === index ? "Close" : "Review"} <span aria-hidden="true">→</span></button>
                      {selected === index ? <RecommendationReasoning item={item} /> : null}
                    </div>
                  ))}
                </section>

                <aside className="product-demo-card product-demo-signal nl-product-signal">
                  <div className="product-demo-card-head"><div><span>FOCUS PRODUCT</span><strong>Cloud Runner</strong></div><span className="status-chip status-chip-live">Mapped</span></div>
                  <div className="product-demo-stock-number"><strong>6.8d</strong><span>projected inventory cover</span></div>
                  <div className="product-demo-bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></div>
                  <dl>
                    <div><dt>Campaign ROAS</dt><dd>4.2×</dd></div>
                    <div><dt>Best creative</dt><dd>Hook 03</dd></div>
                    <div><dt>Incoming stock</dt><dd>11 days</dd></div>
                  </dl>
                </aside>
              </div>
            </main>
          </div>
        </div>
        <p className="product-demo-note">Illustrative merchant data is used to explain the product model. Shopify operating surfaces are live; Meta capabilities should be labeled according to production rollout, and TikTok remains clearly marked until its full provider pipeline is enabled.</p>
      </div>
    </section>
  );
}

function RecommendationReasoning({ item }: { item: (typeof priorities)[number] }) {
  return (
    <div className="product-demo-reasoning">
      <div><span>WHY NORTHSTAR IS SAYING THIS</span><strong>{item.reason}</strong></div>
      <dl>
        <div><dt>Store evidence</dt><dd>Inventory + demand</dd></div>
        <div><dt>Ad evidence</dt><dd>Campaign + creative</dd></div>
        <div><dt>Mapping</dt><dd>High confidence</dd></div>
        <div><dt>Control</dt><dd>Merchant review</dd></div>
      </dl>
      <p>The recommendation stays read-only by default and keeps its evidence visible so the merchant can challenge the conclusion.</p>
    </div>
  );
}
