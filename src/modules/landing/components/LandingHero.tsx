"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { trackLandingEvent } from "../analytics";
import { MetricCard, Pill } from "./LandingPrimitives";
import { TrackedLink } from "./TrackedLink";

const stories = [
  { id: "store", label: "Protect" },
  { id: "ads", label: "Understand" },
  { id: "decision", label: "Act" },
] as const;

const AUTO_ADVANCE_MS = 8_000;
const darkText = { color: "#09090b" } as const;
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
    <section id="top" className="relative overflow-hidden bg-[#080a08] text-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute -left-24 top-24 h-[560px] w-[560px] rounded-full bg-[#00372e]/45 blur-[190px]" />
        <div className="absolute right-[-8%] top-[18%] h-[500px] w-[500px] rounded-full bg-[#314d41]/15 blur-[180px]" />
      </div>

      <div className="relative mx-auto grid min-h-[calc(100vh-72px)] max-w-[1460px] items-center gap-14 px-6 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:px-9 lg:py-24 xl:gap-20">
        <div className="max-w-2xl">
          <Pill className="mb-7 border-white/15 bg-white/[0.05] text-zinc-200">AI growth decisions for Shopify brands</Pill>
          <h1 className="text-6xl font-bold tracking-[-0.065em] text-white sm:text-7xl md:text-8xl xl:text-[96px] xl:leading-[0.9]">
            Know what <span className="text-[#6f8f80]">deserves more.</span>
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-zinc-300 md:text-xl">
            Northstar AI reads your store, inventory, Meta and TikTok performance, campaigns, and creatives together — then shows what to scale, protect, refresh, or test next.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <TrackedLink
              className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-sm font-semibold shadow-2xl shadow-black/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-100"
              style={darkText}
              href="/signup"
              event="hero_install_click"
              properties={{ origin: "hero" }}
            >
              <span style={darkText}>Get started</span><span style={darkText} aria-hidden="true">↗</span>
            </TrackedLink>
            <TrackedLink
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.035] px-8 py-4 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.07]"
              href="#product"
              event="hero_demo_click"
              properties={{ origin: "hero" }}
            >
              See what Northstar does <span aria-hidden="true">↓</span>
            </TrackedLink>
          </div>

          <p className="mt-7 max-w-lg text-sm leading-relaxed text-zinc-500">
            The AI does the analysis. You review the recommendation and stay in control.
          </p>
        </div>

        <div
          className="relative overflow-hidden rounded-[34px] border border-white/10 bg-[#101310] shadow-[0_35px_120px_rgba(0,0,0,.48)]"
          aria-label="Northstar AI product story using illustrative merchant data"
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
          }}
        >
          <div className="flex items-center justify-between gap-4 border-b border-white/10 bg-black/15 px-5 py-4 md:px-6">
            <div className="flex items-center gap-3 text-xs font-medium text-zinc-500">
              <span className="h-2 w-2 rounded-full bg-[#597868]" />
              <span>NORTHSTAR AI / CLOUD RUNNER</span>
            </div>
            <Pill tone={active === "decision" ? "green" : "neutral"}>{stories[activeIndex]?.label}</Pill>
          </div>

          <div className="min-h-[520px] p-5 md:p-7 lg:p-8">
            <HeroStoryPanel id="store" active={active === "store"}><StoreStory /></HeroStoryPanel>
            <HeroStoryPanel id="ads" active={active === "ads"}><AdsStory /></HeroStoryPanel>
            <HeroStoryPanel id="decision" active={active === "decision"}><DecisionStory /></HeroStoryPanel>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-white/10 bg-black/20 p-3" role="tablist" aria-label="Northstar product story">
            {stories.map((story, index) => {
              const selected = active === story.id;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`hero-story-panel-${story.id}`}
                  className={`relative overflow-hidden rounded-full px-4 py-3 text-left transition-all duration-200 ${selected ? "bg-white" : "text-zinc-500 hover:bg-white/[0.055] hover:text-zinc-200"}`}
                  style={selected ? darkText : undefined}
                  onClick={() => chooseStory(story.id)}
                  key={story.id}
                >
                  <span className="mr-2 text-[10px] font-bold opacity-50" style={selected ? darkText : undefined}>0{index + 1}</span>
                  <span className="text-sm font-semibold" style={selected ? darkText : undefined}>{story.label}</span>
                  {selected && !paused && !reducedMotion ? <i key={`${story.id}-${cycleVersion}`} className="ns-hero-progress absolute bottom-0 left-0 h-0.5 w-full origin-left bg-[#597868]" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroStoryPanel({ id, active, children }: { id: StoryId; active: boolean; children: ReactNode }) {
  return <div id={`hero-story-panel-${id}`} role="tabpanel" aria-hidden={!active} className={active ? "ns-story-enter block" : "hidden"}>{children}</div>;
}

function StoryHeading({ eyebrow, title, copy, pill, tone }: { eyebrow: string; title: string; copy: string; pill: string; tone: "neutral" | "green" | "orange" }) {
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
      <StoryHeading eyebrow="Your store" title="Protect the product everyone wants." copy="Northstar AI sees that Cloud Runner is selling faster than the next shipment can arrive." pill="Stock getting tight" tone="orange" />
      <div className="rounded-3xl border border-white/10 bg-[#151a16] p-5 md:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-sm font-medium text-zinc-500">Cloud Runner · Black / EU 42</span>
            <strong className="mt-2 block text-5xl font-extrabold tracking-[-0.055em] text-white">6.8 days</strong>
            <span className="mt-1 block text-sm text-zinc-400">of stock left at the current pace</span>
          </div>
          <Pill tone="orange">New stock in 11 days</Pill>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MetricCard label="Available" value="186" detail="units ready to sell" />
        <MetricCard label="Selling" value="6.4/day" detail="and getting faster" trend="Rising" trendTone="green" />
        <MetricCard label="Incoming" value="72" detail="units on the way" />
      </div>
    </>
  );
}

function AdsStory() {
  return (
    <>
      <StoryHeading eyebrow="Your ads" title="Know what is driving the surge." copy="Northstar AI connects the campaign and creative performance to the demand hitting the product." pill="Strong demand" tone="green" />
      <div className="rounded-3xl border border-white/10 bg-[#131a16] p-5 md:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#91a99e]">Cloud Runner · Prospecting</span>
            <strong className="mt-2 block text-2xl font-semibold text-white">Your best campaign is working.</strong>
            <span className="mt-1 block text-sm text-zinc-400">And UGC · Hook 03 is doing the heavy lifting.</span>
          </div>
          <div className="text-left sm:text-right">
            <strong className="block text-4xl font-extrabold tracking-[-0.045em] text-white">4.2×</strong>
            <span className="text-sm text-zinc-500">return on ad spend</span>
          </div>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MetricCard label="Daily spend" value="EGP 1.95K" detail="up 24% this week" />
        <MetricCard label="Orders" value="31" detail="from this campaign" />
        <MetricCard label="Best ad" value="4.8×" detail="UGC · Hook 03" trend="Keep" trendTone="green" />
      </div>
    </>
  );
}

function DecisionStory() {
  return (
    <>
      <StoryHeading eyebrow="Northstar AI" title="Keep the winner. Move the money." copy="The AI has already connected the ad, product, and inventory context. The ad is working; the product is the constraint." pill="Recommendation ready" tone="green" />
      <div className="grid gap-3 sm:grid-cols-2">
        <ActionCard action="REDUCE" tone="orange" title="Cloud Runner" value="−18%" detail="Protect stock until the shipment arrives" />
        <ActionCard action="SCALE" tone="green" title="Trail Pro" value="+14%" detail="Healthy demand with 28 days of stock" />
      </div>
      <div className="mt-3 rounded-2xl border border-[#405f51]/35 bg-[#17231e] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Pill tone="green">KEEP THE CREATIVE</Pill>
            <strong className="mt-3 block text-lg font-semibold text-white">UGC · Hook 03 is still winning.</strong>
            <p className="mt-1 text-sm leading-relaxed text-zinc-400">Do not kill a good ad because its product is temporarily constrained.</p>
          </div>
          <Pill>See why</Pill>
        </div>
      </div>
    </>
  );
}

function ActionCard({ action, tone, title, value, detail }: { action: string; tone: "green" | "orange"; title: string; value: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/25 p-5 transition-all duration-200 hover:border-white/20">
      <div className="flex items-center justify-between gap-3"><Pill tone={tone}>{action}</Pill><strong className="text-3xl font-extrabold tracking-[-0.04em] text-white">{value}</strong></div>
      <strong className="mt-6 block text-lg font-semibold text-white">{title}</strong>
      <span className="mt-1 block text-sm text-zinc-500">{detail}</span>
    </div>
  );
}
