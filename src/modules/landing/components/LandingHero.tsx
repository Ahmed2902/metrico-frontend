"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { trackLandingEvent } from "../analytics";
import { MetricCard, Pill } from "./LandingPrimitives";
import { TrackedLink } from "./TrackedLink";

const stories = [
  { id: "commerce", label: "Commerce" },
  { id: "meta", label: "Meta" },
  { id: "evidence", label: "Decide" },
] as const;

const AUTO_ADVANCE_MS = 8_000;
const darkText = { color: "#09090b" } as const;
type StoryId = (typeof stories)[number]["id"];

export function LandingHero() {
  const [active, setActive] = useState<StoryId>("commerce");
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
          <Pill className="mb-7 border-white/15 bg-white/[0.05] text-zinc-200">Historical decision intelligence for Shopify brands</Pill>
          <h1 className="text-6xl font-bold tracking-[-0.065em] text-white sm:text-7xl md:text-8xl xl:text-[96px] xl:leading-[0.9]">
            Know what <span className="text-[#0f5b48]">deserves more.</span>
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-zinc-300 md:text-xl">
            Stride connects Shopify business truth with Meta paid-media evidence so you can see what changed, understand why it matters, and know what deserves investigation next.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <TrackedLink className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-sm font-semibold shadow-2xl shadow-black/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-100" style={darkText} href="/install" event="hero_install_click" properties={{ origin: "hero" }}>
              <span style={darkText}>Install on Shopify</span><span style={darkText} aria-hidden="true">↗</span>
            </TrackedLink>
            <TrackedLink className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.035] px-8 py-4 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.07]" href="#product" event="hero_demo_click" properties={{ origin: "hero" }}>
              See the decision workspace <span aria-hidden="true">↓</span>
            </TrackedLink>
          </div>

          <p className="mt-7 max-w-lg text-sm leading-relaxed text-zinc-500">
            Explainable recommendations. Explicit sources. No automatic ad changes.
          </p>
        </div>

        <div className="relative overflow-hidden rounded-[34px] border border-white/10 bg-[#101310] shadow-[0_35px_120px_rgba(0,0,0,.48)]" aria-label="Stride historical intelligence story using illustrative merchant data" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false); }}>
          <div className="flex items-center justify-between gap-4 border-b border-white/10 bg-black/15 px-5 py-4 md:px-6">
            <div className="flex items-center gap-3 text-xs font-medium text-zinc-500"><span className="h-2 w-2 rounded-full bg-[#597868]" /><span>STRIDE / HISTORICAL INTELLIGENCE</span></div>
            <Pill tone={active === "evidence" ? "green" : "neutral"}>{stories[activeIndex]?.label}</Pill>
          </div>

          <div className="min-h-[520px] p-5 md:p-7 lg:p-8">
            <HeroStoryPanel id="commerce" active={active === "commerce"}><CommerceStory /></HeroStoryPanel>
            <HeroStoryPanel id="meta" active={active === "meta"}><MetaStory /></HeroStoryPanel>
            <HeroStoryPanel id="evidence" active={active === "evidence"}><EvidenceStory /></HeroStoryPanel>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-white/10 bg-black/20 p-3" role="tablist" aria-label="Stride product story">
            {stories.map((story, index) => {
              const selected = active === story.id;
              return <button type="button" role="tab" aria-selected={selected} aria-controls={`hero-story-panel-${story.id}`} className={`relative overflow-hidden rounded-full px-4 py-3 text-left transition-all duration-200 ${selected ? "bg-white" : "text-zinc-500 hover:bg-white/[0.055] hover:text-zinc-200"}`} style={selected ? darkText : undefined} onClick={() => chooseStory(story.id)} key={story.id}>
                <span className="mr-2 text-[10px] font-bold opacity-50" style={selected ? darkText : undefined}>0{index + 1}</span>
                <span className="text-sm font-semibold" style={selected ? darkText : undefined}>{story.label}</span>
                {selected && !paused && !reducedMotion ? <i key={`${story.id}-${cycleVersion}`} className="ns-hero-progress absolute bottom-0 left-0 h-0.5 w-full origin-left bg-[#597868]" aria-hidden="true" /> : null}
              </button>;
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
  return <div className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"><div className="max-w-xl"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">{eyebrow}</span><h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] text-white md:text-4xl">{title}</h2><p className="mt-3 text-base leading-relaxed text-zinc-400">{copy}</p></div><Pill tone={tone}>{pill}</Pill></div>;
}

function CommerceStory() {
  return <><StoryHeading eyebrow="Shopify business truth" title="Start with what the store actually did." copy="Stride keeps Shopify revenue, orders, refunds, products, and inventory evidence separate from ad-platform attribution." pill="Shopify truth" tone="green" /><div className="rounded-3xl border border-white/10 bg-[#151a16] p-5 md:p-6"><span className="text-sm font-medium text-zinc-500">Illustrative current period</span><strong className="mt-2 block text-5xl font-extrabold tracking-[-0.055em] text-white">EGP 326K</strong><span className="mt-1 block text-sm text-zinc-400">Shopify revenue · source remains explicit</span></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><MetricCard label="Orders" value="1,284" detail="Shopify" /><MetricCard label="Refund rate" value="3.8%" detail="observed history" /><MetricCard label="History" value="Complete" detail="for this example" /></div></>;
}

function MetaStory() {
  return <><StoryHeading eyebrow="Meta paid-media evidence" title="See how paid performance changed." copy="Campaign, ad-set, ad, and creative metrics stay Meta-attributed. Stride never relabels provider value as Shopify revenue." pill="Meta attributed" tone="neutral" /><div className="rounded-3xl border border-white/10 bg-[#131a16] p-5 md:p-6"><span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#91a99e]">Prospecting · illustrative comparison</span><strong className="mt-2 block text-2xl font-semibold text-white">Spend rose while efficiency weakened.</strong><span className="mt-1 block text-sm text-zinc-400">The useful question is why the historical relationship changed.</span></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><MetricCard label="Spend" value="+29%" detail="vs comparison" /><MetricCard label="Meta ROAS" value="−21%" detail="provider attributed" /><MetricCard label="CTR" value="−17%" detail="observed driver" /></div></>;
}

function EvidenceStory() {
  return <><StoryHeading eyebrow="Stride derived" title="Turn the change into an explainable investigation." copy="A deterministic rule can connect the observed deltas, data quality, and entity context—without pretending to know the future." pill="Evidence ready" tone="green" /><div className="rounded-3xl border border-[#405f51]/35 bg-[#17231e] p-6"><Pill tone="green">HIGH · CAMPAIGN EFFICIENCY</Pill><strong className="mt-4 block text-2xl font-semibold text-white">Inspect audience and creative delivery before increasing spend.</strong><p className="mt-3 text-sm leading-relaxed text-zinc-400">Why flagged: spend increased, Meta ROAS and CTR declined, and CPM increased versus the comparison period. The recommendation is advisory and reviewable.</p></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><MetricCard label="Source" value="Meta" detail="provider evidence" /><MetricCard label="Rule" value="v1.0" detail="deterministic" /><MetricCard label="Action" value="Review" detail="merchant controlled" /></div></>;
}
