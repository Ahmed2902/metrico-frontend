"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEMO_TABS, SAMPLE_LABEL, type DemoTabId } from "../landing-sample-data";

/* The real Metrico app in demo mode, as it looks: the same sidebar, top bar, page header and screens. The pictures are captured from the app by
   `npm run capture:demo` (public/demo/*.webp), so they stay what the product is without bringing any app code or styles into this page.
   A tour moves through Money, Ads, Stock, Visitors and Assistant, six seconds each. It pauses on hover, focus or a click, and can be paused or jumped
   with the controls. With reduced motion it does not move: it shows the first tab. Everything shown is sample data. */

const STEP_MS = 6000;
const SIZES = { desktop: { width: 2000, height: 1250 }, mobile: { width: 780, height: 1688 } } as const;
const ALT: Record<DemoTabId, string> = {
  money: "The Money screen: revenue, profit and where the money is, from Shopify sales to cash from Bosta and card payments.",
  ads: "The Ads screen: spend and platform-reported ROAS for Meta, TikTok and Google Ads.",
  stock: "The Products screen on its Inventory tab: products running low and days of cover.",
  visitors: "The Tracking screen on its Storefront funnel tab: where shoppers drop off, and sessions by device.",
  assistant: "The AI connections screen: connected assistants with read-only access and a sample question about money.",
};

export function DemoSection() {
  const [active, setActive] = useState<DemoTabId>("money");
  const [playing, setPlaying] = useState(true);
  const [hovering, setHovering] = useState(false);
  const [inView, setInView] = useState(false);
  const [reduced, setReduced] = useState(true); // until we know, stand still
  const frame = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const el = frame.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), { threshold: 0.35 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const running = playing && !hovering && inView && !reduced;
  const next = useCallback(() => setActive((id) => DEMO_TABS[(DEMO_TABS.findIndex((t) => t.id === id) + 1) % DEMO_TABS.length]!.id), []);
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(next, STEP_MS);
    return () => clearTimeout(timer);
  }, [running, active, next]);

  const choose = (id: DemoTabId) => { setActive(id); setPlaying(false); };
  const move = (event: React.KeyboardEvent, index: number) => {
    const last = DEMO_TABS.length - 1;
    const to = event.key === "ArrowRight" ? (index + 1) % DEMO_TABS.length : event.key === "ArrowLeft" ? (index + last) % DEMO_TABS.length : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (to === null) return;
    event.preventDefault();
    choose(DEMO_TABS[to]!.id);
    document.getElementById(`demo-tab-${DEMO_TABS[to]!.id}`)?.focus();
  };

  return (
    <section id="demo" className="lp-demo" aria-labelledby="demo-title" data-track-view="demo_view">
      <div className="lp-container">
        <header className="lp-section-head lp-head-center" data-reveal>
          <h2 id="demo-title">See it with a sample store</h2>
          <p className="lp-intro">The real app, filled with made-up numbers.</p>
        </header>
        <div className="lp-demo-stage" data-reveal>
          <figure
            ref={frame}
            className="lp-appwindow"
            aria-label="Metrico, shown with sample data"
            onMouseEnter={() => setHovering(true)}
            onMouseLeave={() => setHovering(false)}
            onFocus={() => setHovering(true)}
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHovering(false); }}
          >
            <div className="lp-appbar">
              <span className="lp-dots" aria-hidden="true"><i /><i /><i /></span>
              <span className="lp-apptitle">Metrico</span>
              <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span>
            </div>
            <div className="lp-tourbar">
              <div className="lp-tabs lp-demo-tabs" role="tablist" aria-label="Metrico screens">
                {DEMO_TABS.map((t, index) => (
                  <button key={t.id} type="button" role="tab" id={`demo-tab-${t.id}`} aria-selected={active === t.id} aria-controls="demo-panel" tabIndex={active === t.id ? 0 : -1} onClick={() => choose(t.id)} onKeyDown={(event) => move(event, index)}>
                    {t.label}
                    {active === t.id && running ? <span key={`${t.id}-${running}`} className="lp-tour-progress" style={{ animationDuration: `${STEP_MS}ms` }} aria-hidden="true" /> : null}
                  </button>
                ))}
              </div>
              {reduced ? null : (
                <button type="button" className="lp-tour-toggle" aria-pressed={!playing} onClick={() => setPlaying((value) => !value)}>
                  {playing ? "Pause tour" : "Play tour"}
                </button>
              )}
            </div>
            <div id="demo-panel" role="tabpanel" aria-labelledby={`demo-tab-${active}`} className="lp-shots" aria-live="off">
              {DEMO_TABS.map((t) => (
                <div key={t.id} className="lp-shot" data-active={active === t.id || undefined} aria-hidden={active === t.id ? undefined : true}>
                  <picture>
                    <source media="(max-width: 640px)" srcSet={`/demo/${t.id}-mobile.webp`} width={SIZES.mobile.width} height={SIZES.mobile.height} />
                    <img src={`/demo/${t.id}-desktop.webp`} alt={active === t.id ? ALT[t.id] : ""} width={SIZES.desktop.width} height={SIZES.desktop.height} loading="lazy" decoding="async" />
                  </picture>
                </div>
              ))}
            </div>
          </figure>
        </div>
      </div>
    </section>
  );
}
