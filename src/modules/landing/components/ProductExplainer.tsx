"use client";

import Link from "next/link";
import { SAMPLE_LABEL, SAMPLE_TIMELINE, STATEMENT_CYCLE } from "../landing-sample-data";
import { IconTile, LandingIcon } from "./LandingIcons";
import { useLoopingStep } from "./useLoopingStep";

/* Two panels that play slowly while they are on screen: the Money statement filling in line by line, and recommendations arriving one after another.
   Everything is sample data. The panels are plain lists, so a screen reader or a reduced-motion visitor gets the finished content straight away. */
function StatementPanel() {
  const { ref, step } = useLoopingStep<HTMLElement>(STATEMENT_CYCLE.length, 850, 3600);
  return (
    <figure ref={ref} className="lp-window" aria-label="Money statement, shown with sample data">
      <div className="lp-window-bar"><span>Money statement</span><span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span></div>
      <ul className="lp-cycle">
        {STATEMENT_CYCLE.map((line, index) => (
          <li key={line.id} data-tone={line.tone} data-shown={index < step || undefined}>
            <span className="lp-cycle-label">{line.label}{line.note ? <small>{line.note}</small> : null}</span>
            <strong>{line.value}</strong>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function TimelinePanel() {
  const { ref, step } = useLoopingStep<HTMLElement>(SAMPLE_TIMELINE.length, 1100, 3600);
  return (
    <figure ref={ref} className="lp-window" aria-label="Recommendations, shown with sample data">
      <div className="lp-window-bar"><span>Recommendations</span><span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span></div>
      <ol className="lp-timeline">
        {SAMPLE_TIMELINE.map((item, index) => (
          <li key={item.id} data-shown={index < step || undefined}>
            <IconTile name={item.icon} tone={item.tone} size={40} />
            <div className="lp-timeline-body">
              <span className="lp-chip" data-tone={item.tone}>{item.chip}</span>
              <strong>{item.title}</strong>
              <small>{item.detail}</small>
            </div>
            <time className="lp-timeline-time"><LandingIcon name="clock" size={13} />{item.time}</time>
          </li>
        ))}
      </ol>
    </figure>
  );
}

export function ProductExplainer() {
  return (
    <section id="product" className="lp-explainer" data-track-view="product_walkthrough_view" aria-labelledby="explainer-title">
      <div className="lp-container">
        <header className="lp-section-head lp-head-center" data-reveal>
          <IconTile name="plug" tone="amber" />
          <h2 id="explainer-title">Connect <span className="lp-amber">this morning</span></h2>
          <p className="lp-intro">Connect Shopify and your ad accounts, and in Beta your courier and payment gateways. Metrico builds the statement and keeps the next decisions coming.</p>
        </header>
        <div className="lp-explainer-grid" data-reveal>
          <div className="lp-explainer-col">
            <StatementPanel />
            <div className="lp-caption">
              <IconTile name="money" tone="green" size={44} />
              <h3>A statement you can trust</h3>
              <p>Every line names its source. A cost Metrico does not have yet shows as Unknown, never as 0.</p>
              <Link className="lp-textlink" href="/features">Learn more <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <div className="lp-explainer-col">
            <TimelinePanel />
            <div className="lp-caption">
              <IconTile name="growth" tone="blue" size={44} />
              <h3>Recommendations with their evidence</h3>
              <p>Each suggestion points back to the numbers behind it. Metrico never changes your campaigns.</p>
              <Link className="lp-textlink" href="/product/campaign-intelligence">Learn more <span aria-hidden="true">→</span></Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
