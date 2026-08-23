"use client";

import { useMemo, useState, type ReactNode } from "react";
import { trackLandingEvent } from "../analytics";
import { TrackedLink } from "./TrackedLink";

const stories = [
  { id: "supply", label: "Inventory" },
  { id: "demand", label: "Ads" },
  { id: "decision", label: "Decision" },
] as const;

type StoryId = (typeof stories)[number]["id"];

export function LandingHero() {
  const [active, setActive] = useState<StoryId>("decision");
  const activeIndex = useMemo(() => stories.findIndex((story) => story.id === active), [active]);

  const chooseStory = (id: StoryId) => {
    setActive(id);
    trackLandingEvent("hero_story_change", { story: id, interaction: "click" });
  };

  return (
    <section id="top" className="landing-hero">
      <div className="container-landing landing-hero-grid">
        <div className="landing-hero-copy">
          <p className="landing-kicker"><i /> Inventory + ad intelligence for Shopify</p>
          <h1>
            <span>Inventory knows what happened.</span>
            <strong>Ads show what&apos;s accelerating.</strong>
            <em>Know what happens next.</em>
          </h1>
          <p className="landing-hero-lede">
            Northstar connects Shopify inventory and sales with Meta and TikTok paid-demand signals to understand products, campaigns, and creatives — then turn that evidence into clearer SCALE, HOLD, REDUCE, or PAUSE decisions.
          </p>
          <div className="landing-actions">
            <TrackedLink className="landing-button landing-button-light" href="/signup" event="hero_install_click" properties={{ origin: "hero" }}>
              Start with Shopify <span aria-hidden="true">↗</span>
            </TrackedLink>
            <TrackedLink className="landing-text-link" href="#how-it-works" event="hero_demo_click" properties={{ origin: "hero" }}>
              See how it works <span aria-hidden="true">↓</span>
            </TrackedLink>
          </div>
          <div className="landing-trust-strip" aria-label="Northstar product scope">
            <span><b>01</b> Shopify operating truth</span>
            <span><b>02</b> Meta + TikTok paid demand</span>
            <span><b>03</b> Campaign + creative intelligence</span>
          </div>
        </div>

        <div className="hero-product-story" aria-label="Northstar product story using sample merchant data">
          <div className="hero-product-bar">
            <span className="hero-product-status" />
            <span>northstar / sample Cloud Runner scenario</span>
            <strong>{stories[activeIndex]?.label}</strong>
          </div>

          <div className="hero-story-stage">
            <HeroStoryPanel id="supply" active={active === "supply"}>
              <div className="hero-story-heading">
                <div><span>SHOPIFY / SAMPLE INVENTORY VIEW</span><strong>See the product runway before you buy more demand.</strong></div>
                <span className="status-chip status-chip-live">Shopify source live</span>
              </div>
              <div className="hero-story-metric"><strong>6.8d</strong><span>sample inventory cover</span></div>
              <dl className="hero-story-facts">
                <div><dt>Available</dt><dd>186 units</dd></div>
                <div><dt>30d net sales</dt><dd>128 units</dd></div>
                <div><dt>Incoming</dt><dd>72 in 11d</dd></div>
              </dl>
              <div className="hero-inline-insight"><span>STOCK RISK</span><strong>Current demand can outrun replenishment.</strong></div>
              <DecisionRail activeStep={0} />
            </HeroStoryPanel>

            <HeroStoryPanel id="demand" active={active === "demand"}>
              <div className="hero-story-heading">
                <div><span>META + TIKTOK / PAID DEMAND PREVIEW</span><strong>Understand where the growth is actually coming from.</strong></div>
                <span className="status-chip status-chip-preview">Paid demand preview</span>
              </div>
              <div className="hero-channel-grid">
                <article><span>META</span><strong>4.2× ROAS</strong><small>EGP 1,950/day · +24% spend</small></article>
                <article><span>TIKTOK</span><strong>3.6× ROAS</strong><small>EGP 1,120/day · +18% spend</small></article>
              </div>
              <dl className="hero-story-facts">
                <div><dt>Best campaign</dt><dd>Cloud Runner Prospecting</dd></div>
                <div><dt>Best creative</dt><dd>UGC · Hook 03</dd></div>
                <div><dt>Creative fatigue</dt><dd>Rising</dd></div>
              </dl>
              <div className="hero-inline-insight"><span>INVESTMENT SIGNAL</span><strong>Shift budget toward the campaign and creative with healthy inventory behind it.</strong></div>
              <DecisionRail activeStep={1} />
            </HeroStoryPanel>

            <HeroStoryPanel id="decision" active={active === "decision"}>
              <div className="hero-story-heading">
                <div><span>NORTHSTAR / RECOMMENDATION PREVIEW</span><strong>Turn product, campaign, and creative evidence into one next move.</strong></div>
                <span className="status-chip status-chip-preview">Preview</span>
              </div>
              <div className="hero-decision-summary">
                <span>ILLUSTRATIVE NEXT MOVE</span>
                <strong>REDUCE Cloud Runner spend 18%</strong>
                <p>Inventory cover is shorter than replenishment lead time while paid demand is accelerating. Keep the stronger creative live, but move incremental budget toward products with healthier runway.</p>
              </div>
              <div className="hero-decision-stats">
                <div><small>STOCK COVER</small><strong>6.8d</strong></div>
                <div><small>REPLENISHMENT</small><strong>11d</strong></div>
                <div><small>PAID PRESSURE</small><strong>+24%</strong></div>
              </div>
              <DecisionRail activeStep={3} />
            </HeroStoryPanel>
          </div>

          <div className="hero-story-tabs" role="tablist" aria-label="Product story">
            {stories.map((story, index) => (
              <button
                type="button"
                role="tab"
                aria-selected={active === story.id}
                aria-controls={`hero-story-panel-${story.id}`}
                className={active === story.id ? "is-active" : ""}
                onClick={() => chooseStory(story.id)}
                key={story.id}
              >
                <b>0{index + 1}</b>
                <span>{story.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroStoryPanel({ id, active, children }: { id: StoryId; active: boolean; children: ReactNode }) {
  return <section id={`hero-story-panel-${id}`} role="tabpanel" className={`hero-story-panel hero-story-${id}${active ? " is-active" : ""}`} aria-hidden={!active}>{children}</section>;
}

function DecisionRail({ activeStep }: { activeStep: number }) {
  const labels = ["Data", "Forecast", "Risk", "Action"];
  return (
    <div className="decision-rail" aria-label="Northstar reasoning path">
      {labels.map((label, index) => (
        <div className={index <= activeStep ? "is-active" : ""} key={label}>
          <i />
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
