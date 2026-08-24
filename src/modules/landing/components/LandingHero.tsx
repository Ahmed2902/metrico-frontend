"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { trackLandingEvent } from "../analytics";
import { MetricCard, Pill } from "./LandingPrimitives";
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
    <section id="top" className="relative overflow-hidden bg-[#09090B] text-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute left-[-12%] top-[16%] h-[420px] w-[420px] rounded-full bg-emerald-500/10 blur-[140px]" />
        <div className="absolute right-[-6%] top-[8%] h-[520px] w-[520px] rounded-full bg-blue-600/10 blur-[160px]" />
      </div>

      <div className="relative mx-auto grid min-h-[calc(100vh-72px)] max-w-[1460px] items-center gap-14 px-6 py-20 lg:grid-cols-[0.82fr_1.18fr] lg:px-9 lg:py-24 xl:gap-20">
        <div className="max-w-2xl">
          <Pill className="mb-7">Commerce intelligence for paid growth</Pill>
          <h1 className="text-5xl font-bold tracking-[-0.055em] text-white sm:text-6xl md:text-7xl xl:text-[82px] xl:leading-[0.94]">
            Know where your next <span className="bg-gradient-to-r from-emerald-300 via-white to-blue-300 bg-clip-text text-transparent">ad dollar should go.</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-zinc-400 md:text-xl">
            Northstar connects Shopify with paid acquisition data so you can scale the right products, protect inventory, and know when a campaign or creative should change.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <TrackedLink
              className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-7 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/10 transition-all duration-200 hover:scale-[1.03] hover:bg-emerald-300"
              href="/signup"
              event="hero_install_click"
              properties={{ origin: "hero" }}
            >
              Get started <span aria-hidden="true">↗</span>
            </TrackedLink>
            <TrackedLink
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-7 py-3.5 text-sm font-semibold text-zinc-200 backdrop-blur-xl transition-all duration-200 hover:border-zinc-700 hover:bg-white/[0.07]"
              href="#how-it-works"
              event="hero_demo_click"
              properties={{ origin: "hero" }}
            >
              See how it works <span aria-hidden="true">↓</span>
            </TrackedLink>
          </div>

          <p className="mt-6 max-w-lg text-sm leading-relaxed text-zinc-600">
            Recommendations stay read-only by default. You see the action and the evidence; you stay in control.
          </p>
        </div>

        <div
          className="relative overflow-hidden rounded-[30px] border border-white/10 bg-zinc-900/55 shadow-2xl shadow-black/40 backdrop-blur-xl"
          aria-label="Northstar product story using illustrative merchant data"
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
          }}
        >
          <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 md:px-6">
            <div className="flex items-center gap-3 text-xs font-medium text-zinc-500">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>NORTHSTAR / CLOUD RUNNER</span>
            </div>
            <Pill tone={active === "decision" ? "green" : active === "ads" ? "blue" : "neutral"}>{stories[activeIndex]?.label}</Pill>
          </div>

          <div className="min-h-[520px] p-5 md:p-7 lg:p-8">
            <HeroStoryPanel id="store" active={active === "store"}>
              <StoreStory />
            </HeroStoryPanel>
            <HeroStoryPanel id="ads" active={active === "ads"}>
              <AdsStory />
            </HeroStoryPanel>
            <HeroStoryPanel id="decision" active={active === "decision"}>
              <DecisionStory />
            </HeroStoryPanel>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-white/10 bg-black/20 p-3" role="tablist" aria-label="Northstar product story">
            {stories.map((story, index) => (
              <button
                type="button"
                role="tab"
                aria-selected={active === story.id}
                aria-controls={`hero-story-panel-${story.id}`}
                className={`relative overflow-hidden rounded-full px-4 py-3 text-left transition-all duration-200 ${active === story.id ? "bg-white text-zinc-950" : "text-zinc-500 hover:bg-white/[0.055] hover:text-zinc-200"}`}
                onClick={() => chooseStory(story.id)}
                key={story.id}
              >
                <span className="mr-2 text-[10px] font-bold opacity-50">0{index + 1}</span>
                <span className="text-sm font-semibold">{story.label}</span>
                {active === story.id && !paused && !reducedMotion ? <i key={`${story.id}-${cycleVersion}`} className="ns-hero-progress absolute bottom-0 left-0 h-0.5 w-full origin-left bg-emerald-400" aria-hidden="true" /> : null}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroStoryPanel({ id, active, children }: { id: StoryId; active: boolean; children: ReactNode }) {
  return (
    <div id={`hero-story-panel-${id}`} role="tabpanel" aria-hidden={!active} className={active ? "ns-story-enter block" : "hidden"}>
      {children}
    </div>
  );
}

function StoryHeading({ eyebrow, title, copy, pill, tone }: { eyebrow: string; title: string; copy: string; pill: string; tone: "neutral" | "green" | "blue" | "violet" | "orange" }) {
  return (
    <div className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="max-w-xl">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">{eyebrow}</span>
        <h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] text-white md:text-4xl">{title}</h2>
        <p className="mt-3 text-base leading-relaxed text-zinc-400">{copy}</p>
      </div>
      <Pill tone={tone}>{pill}</Pill>
    </div>
  );
}

function StoreStory() {
  return (
    <>
      <StoryHeading
        eyebrow="Shopify / Store"
        title="Sell more without running out."
        copy="Cloud Runner is selling faster than replenishment can cover at the current demand rate."
        pill="Inventory risk rising"
        tone="orange"
      />
      <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.025] p-5 md:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-sm font-medium text-zinc-500">Cloud Runner · Black / EU 42</span>
            <strong className="mt-2 block text-5xl font-extrabold tracking-[-0.055em] text-white">6.8 days</strong>
            <span className="mt-1 block text-sm text-zinc-400">projected inventory cover</span>
          </div>
          <Pill tone="orange">Restock in 11 days</Pill>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MetricCard label="Available" value="186" detail="units on hand" />
        <MetricCard label="Velocity" value="6.4/day" detail="recent sales rate" trend="Rising" trendTone="green" />
        <MetricCard label="Incoming" value="72" detail="units in 11 days" />
      </div>
    </>
  );
}

function AdsStory() {
  return (
    <>
      <StoryHeading
        eyebrow="Meta / Paid demand"
        title="See what is creating the demand."
        copy="A strong campaign and a winning UGC creative are pushing Cloud Runner faster than the store can safely support."
        pill="Strong demand"
        tone="blue"
      />
      <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-blue-400/[0.09] to-transparent p-5 md:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-200">Broad Prospecting</span>
            <strong className="mt-2 block text-2xl font-semibold text-white">Cloud Runner campaign</strong>
            <span className="mt-1 block text-sm text-zinc-400">Sales · Purchase optimization</span>
          </div>
          <div className="text-left sm:text-right">
            <strong className="block text-4xl font-extrabold tracking-[-0.045em] text-white">4.2×</strong>
            <span className="text-sm text-zinc-500">ROAS</span>
          </div>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MetricCard label="Spend" value="EGP 1.95K" detail="per day" trend="+24%" trendTone="blue" />
        <MetricCard label="Purchases" value="31" detail="7-day attributed" />
        <MetricCard label="Best creative" value="4.8×" detail="UGC · Hook 03" trend="Keep" trendTone="green" />
      </div>
    </>
  );
}

function DecisionStory() {
  return (
    <>
      <StoryHeading
        eyebrow="Northstar / Decision"
        title="Move the next dollar somewhere safer."
        copy="The campaign is working. The inventory constraint changes where incremental budget should go."
        pill="Illustrative recommendation"
        tone="green"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <ActionCard action="REDUCE" tone="orange" title="Cloud Runner" value="−18%" detail="Strong performance · 6.8 days cover" />
        <ActionCard action="SCALE" tone="green" title="Trail Pro" value="+14%" detail="Healthy demand · 28 days cover" />
      </div>
      <div className="mt-3 rounded-2xl border border-violet-400/20 bg-violet-400/[0.07] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Pill tone="violet">CREATIVE</Pill>
            <strong className="mt-3 block text-lg font-semibold text-white">Keep UGC · Hook 03</strong>
            <p className="mt-1 text-sm leading-relaxed text-zinc-400">The creative is still winning. Inventory — not the asset — is the current constraint.</p>
          </div>
          <Pill>View evidence</Pill>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Pill>Mapping confidence: High</Pill>
        <Pill>Optimization signal: Stable</Pill>
        <Pill>Restock: 11 days</Pill>
      </div>
    </>
  );
}

function ActionCard({ action, tone, title, value, detail }: { action: string; tone: "green" | "orange"; title: string; value: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/25 p-5 transition-all duration-200 hover:border-zinc-700">
      <div className="flex items-center justify-between gap-3">
        <Pill tone={tone}>{action}</Pill>
        <strong className="text-3xl font-extrabold tracking-[-0.04em] text-white">{value}</strong>
      </div>
      <strong className="mt-6 block text-lg font-semibold text-white">{title}</strong>
      <span className="mt-1 block text-sm text-zinc-500">{detail}</span>
    </div>
  );
}
