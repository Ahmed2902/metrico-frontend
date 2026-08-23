"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { trackLandingEvent } from "../analytics";
import { TrackedLink } from "./TrackedLink";

const stories = [
  { id: "store", label: "Store" },
  { id: "ads", label: "Ads" },
  { id: "decision", label: "Decision" },
] as const;

const AUTO_ADVANCE_MS = 8_000;
type StoryId = (typeof stories)[number]["id"];

export function LandingHero() {
  const [active, setActive] = useState<StoryId>("store");
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [cycleVersion, setCycleVersion] = useState(0);
  const activeIndex = useMemo(() => stories.findIndex((story) => story.id === active), [active]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion) return;
    const timer = window.setTimeout(() => {
      if (document.hidden) return;
      setActive((current) => {
        const index = stories.findIndex((story) => story.id === current);
        return stories[(index + 1) % stories.length].id;
      });
      setCycleVersion((version) => version + 1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [active, cycleVersion, paused, reducedMotion]);

  const chooseStory = (id: StoryId) => {
    setActive(id);
    setCycleVersion((version) => version + 1);
    trackLandingEvent("hero_story_change", { story: id, interaction: "manual" });
  };

  return (
    <section id="top" className="landing-hero nl-hero">
      <div className="container-landing landing-hero-grid nl-hero-grid">
        <div className="landing-hero-copy nl-hero-copy">
          <p className="landing-kicker"><i /> Commerce intelligence for paid growth</p>
          <h1>
            <span>Know where your next</span>
            <strong>ad dollar should go.</strong>
          </h1>
          <p className="landing-hero-lede">
            Northstar connects Shopify with paid acquisition data to understand products, inventory, campaigns, ads, and creatives together — so you can see what is working, what can safely scale, and where spending should change before performance or stock becomes a problem.
          </p>
          <div className="landing-actions">
            <TrackedLink className="landing-button landing-button-light" href="/signup" event="hero_install_click" properties={{ origin: "hero" }}>
              Connect your store <span aria-hidden="true">↗</span>
            </TrackedLink>
            <TrackedLink className="landing-text-link" href="#how-it-works" event="hero_demo_click" properties={{ origin: "hero" }}>
              See how it works <span aria-hidden="true">↓</span>
            </TrackedLink>
          </div>
          <div className="landing-trust-strip nl-provider-strip" aria-label="Northstar data sources">
            <span><b>SHOPIFY</b> Store truth</span>
            <span><b>META</b> Paid demand</span>
            <span><b>TIKTOK</b> Paid demand</span>
          </div>
        </div>

        <div
          className="hero-product-story nl-hero-product"
          aria-label="Northstar product story using illustrative merchant data"
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
          }}
        >
          <div className="hero-product-bar">
            <span className="hero-product-status" />
            <span>northstar / Cloud Runner scenario</span>
            <strong>{stories[activeIndex]?.label}</strong>
          </div>

          <div className="hero-story-stage nl-hero-stage">
            <HeroStoryPanel id="store" active={active === "store"}>
              <div className="hero-story-heading">
                <div><span>SHOPIFY / STORE VIEW</span><strong>Understand the business before judging the ad account.</strong></div>
                <span className="status-chip status-chip-live">Store data</span>
              </div>
              <div className="nl-hero-product-name"><span>Cloud Runner</span><small>Black / EU 42</small></div>
              <div className="nl-store-kpi"><strong>EGP 84.3K</strong><span>30-day net revenue</span></div>
              <dl className="nl-metric-grid nl-metric-grid-store">
                <div><dt>Available</dt><dd>186</dd><small>units</small></div>
                <div><dt>30d sold</dt><dd>128</dd><small>units</small></div>
                <div><dt>Velocity</dt><dd>6.4</dd><small>/ day</small></div>
                <div><dt>Incoming</dt><dd>72</dd><small>in 11 days</small></div>
              </dl>
              <div className="hero-inline-insight nl-inline-insight"><span>STORE SIGNAL</span><strong>Demand is accelerating while available coverage is tightening.</strong></div>
              <DecisionRail activeStep={0} />
            </HeroStoryPanel>

            <HeroStoryPanel id="ads" active={active === "ads"}>
              <div className="hero-story-heading">
                <div><span>META / CAMPAIGN + CREATIVE</span><strong>Understand what is driving paid demand, not just the blended ROAS.</strong></div>
                <span className="status-chip status-chip-preview">Paid demand</span>
              </div>
              <div className="nl-campaign-card">
                <div><span>Cloud Runner · Broad Prospecting</span><small>SALES · PURCHASE OPTIMIZATION</small></div>
                <strong>4.2× <small>ROAS</small></strong>
              </div>
              <dl className="nl-metric-grid">
                <div><dt>Spend</dt><dd>EGP 1,950</dd><small>/ day</small></div>
                <div><dt>7d change</dt><dd>+24%</dd><small>spend</small></div>
                <div><dt>Purchases</dt><dd>31</dd><small>attributed</small></div>
                <div><dt>Learning</dt><dd>Stable</dd><small>signal</small></div>
              </dl>
              <div className="nl-creative-row"><span>BEST CREATIVE</span><strong>UGC · Hook 03</strong><b>4.8× ROAS</b><small>CTR 2.1% · Frequency 2.3</small></div>
              <DecisionRail activeStep={1} />
            </HeroStoryPanel>

            <HeroStoryPanel id="decision" active={active === "decision"}>
              <div className="hero-story-heading">
                <div><span>NORTHSTAR / DECISION</span><strong>Separate a good ad from a good place to invest more money.</strong></div>
                <span className="status-chip status-chip-preview">Illustrative</span>
              </div>
              <div className="nl-decision-primary">
                <span>RECOMMENDED ALLOCATION</span>
                <strong>REDUCE <b>18%</b></strong>
                <p>Cloud Runner Prospecting is efficient, but projected stock cover is shorter than replenishment lead time.</p>
              </div>
              <div className="nl-decision-grid">
                <article><span>REALLOCATE</span><strong>Trail Pro</strong><small>3.9× ROAS · 28d cover · stable signal</small></article>
                <article><span>CREATIVE</span><strong>Keep Hook 03</strong><small>The asset is strong. Inventory is the constraint.</small></article>
              </div>
              <dl className="nl-decision-evidence">
                <div><dt>Cover</dt><dd>6.8d</dd></div>
                <div><dt>Restock</dt><dd>11d</dd></div>
                <div><dt>Paid pressure</dt><dd>+24%</dd></div>
                <div><dt>Mapping</dt><dd>High</dd></div>
              </dl>
              <DecisionRail activeStep={3} />
            </HeroStoryPanel>
          </div>

          <div className="hero-story-tabs" role="tablist" aria-label="Northstar product story">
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
                {active === story.id && !paused && !reducedMotion ? <i key={`${story.id}-${cycleVersion}`} className="nl-tab-progress" aria-hidden="true" /> : null}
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
  const labels = ["Commerce", "Advertising", "Forecast", "Decision"];
  return (
    <div className="decision-rail nl-decision-rail" aria-label="Northstar reasoning path">
      {labels.map((label, index) => (
        <div className={index <= activeStep ? "is-active" : ""} key={label}>
          <i />
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
