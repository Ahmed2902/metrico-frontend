"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { trackLandingEvent } from "../analytics";
import { TrackedLink } from "./TrackedLink";

const stories = [
  { id: "supply", label: "Supply" },
  { id: "demand", label: "Demand" },
  { id: "decision", label: "Decision" },
] as const;

type StoryId = (typeof stories)[number]["id"];

export function LandingHero() {
  const [active, setActive] = useState<StoryId>("supply");
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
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
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setActive((current) => {
        const index = stories.findIndex((story) => story.id === current);
        return stories[(index + 1) % stories.length].id;
      });
    }, 4600);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion]);

  const chooseStory = (id: StoryId) => {
    setActive(id);
    trackLandingEvent("hero_story_change", { story: id, interaction: "click" });
  };

  return (
    <section id="top" className="landing-hero">
      <div className="container-landing landing-hero-grid">
        <div className="landing-hero-copy">
          <p className="landing-kicker"><i /> Commerce intelligence for Shopify</p>
          <h1>
            <span>Inventory knows what happened.</span>
            <strong>Know what happens next.</strong>
          </h1>
          <p className="landing-hero-lede">
            Build a reliable Shopify operating picture from catalog, inventory, orders, and demand history today — then layer forecasting and paid-demand intelligence on top as those product layers come online.
          </p>
          <div className="landing-actions">
            <TrackedLink className="landing-button landing-button-light" href="/signup" event="hero_install_click" properties={{ origin: "hero" }}>
              Start with Shopify <span aria-hidden="true">↗</span>
            </TrackedLink>
            <TrackedLink className="landing-text-link" href="#how-it-works" event="hero_demo_click" properties={{ origin: "hero" }}>
              See how it works <span aria-hidden="true">↓</span>
            </TrackedLink>
          </div>
          <div className="landing-trust-strip" aria-label="Northstar product status">
            <span><b>01</b> Shopify operating data live</span>
            <span><b>02</b> Forecast + Meta intelligence preview</span>
            <span><b>03</b> Read-only by default</span>
          </div>
        </div>

        <div
          className="hero-product-story"
          aria-label="Northstar product story using sample merchant data"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
          }}
        >
          <div className="hero-product-bar">
            <span className="hero-product-status" />
            <span>northstar / sample Cloud Runner scenario</span>
            <strong>{stories[activeIndex]?.label}</strong>
          </div>

          <div className="hero-story-stage">
            <HeroStoryPanel id="supply" active={active === "supply"}>
              <div className="hero-story-heading">
                <div><span>SHOPIFY / SAMPLE SUPPLY VIEW</span><strong>Start from the operating truth you already own.</strong></div>
                <span className="status-chip status-chip-live">Shopify source live</span>
              </div>
              <div className="hero-story-metric"><strong>186</strong><span>sample units on hand</span></div>
              <dl className="hero-story-facts">
                <div><dt>30-day net demand</dt><dd>+31%</dd></div>
                <div><dt>Tracked locations</dt><dd>4</dd></div>
                <div><dt>Incoming quantity</dt><dd>72 units</dd></div>
              </dl>
              <DecisionRail activeStep={0} />
            </HeroStoryPanel>

            <HeroStoryPanel id="demand" active={active === "demand"}>
              <div className="hero-story-heading">
                <div><span>PAID DEMAND / PREVIEW</span><strong>Add advertising pressure to the picture.</strong></div>
                <span className="status-chip status-chip-preview">Meta connection preview</span>
              </div>
              <div className="hero-story-metric"><strong>4.2×</strong><span>illustrative ROAS</span></div>
              <dl className="hero-story-facts">
                <div><dt>Daily spend</dt><dd>EGP 1,950</dd></div>
                <div><dt>7-day change</dt><dd>+24%</dd></div>
                <div><dt>Demand pressure</dt><dd>Rising</dd></div>
              </dl>
              <DecisionRail activeStep={1} />
            </HeroStoryPanel>

            <HeroStoryPanel id="decision" active={active === "decision"}>
              <div className="hero-story-heading">
                <div><span>NORTHSTAR / RECOMMENDATION PREVIEW</span><strong>Turn the combined signal into one next move.</strong></div>
                <span className="status-chip status-chip-preview">Preview</span>
              </div>
              <div className="hero-decision-summary">
                <span>ILLUSTRATIVE NEXT MOVE</span>
                <strong>Reduce Meta spend 18%</strong>
                <p>This scene demonstrates the future combined decision layer. It is not presented as a live merchant recommendation until Meta mapping and forecasting are enabled.</p>
              </div>
              <div className="hero-decision-stats">
                <div><small>SAMPLE COVER</small><strong>6.8d</strong></div>
                <div><small>SAMPLE REPLENISHMENT</small><strong>11d</strong></div>
                <div><small>SAMPLE REVENUE AT RISK</small><strong>EGP 18.4k</strong></div>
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
                {active === story.id && !reducedMotion ? <i aria-hidden="true" /> : null}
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
