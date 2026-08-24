"use client";

import { useState } from "react";
import { trackLandingEvent } from "../analytics";
import { Pill } from "./LandingPrimitives";

export function ForecastStory() {
  const [protectedRunway, setProtectedRunway] = useState(false);

  const selectScenario = (next: boolean) => {
    setProtectedRunway(next);
    trackLandingEvent("forecast_interaction", { scenario: next ? "recommended_allocation" : "current_trajectory" });
  };

  return (
    <section id="forecast" className="bg-[#f4f4ef] py-24 text-zinc-950 md:py-32" data-track-view="forecast_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid items-center gap-14 lg:grid-cols-[0.72fr_1.28fr] lg:gap-20">
          <div>
            <Pill className="mb-6 border-zinc-300 bg-white text-zinc-700">Stay ahead of stockouts</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[78px] lg:leading-[0.95]">
              Sell more without selling out.
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-600 md:text-xl">
              See the gap before it happens. Northstar shows when paid demand is moving faster than inventory — and how a smaller budget change can bridge you to the next shipment.
            </p>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              <Stat label="Stock at current pace" value="6.8 days" />
              <Stat label="Next shipment" value="11 days" />
            </div>

            <div className="mt-8 inline-flex rounded-full border border-zinc-300 bg-white p-1.5">
              <button type="button" aria-pressed={!protectedRunway} onClick={() => selectScenario(false)} className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-all ${!protectedRunway ? "bg-zinc-950 text-white" : "text-zinc-500 hover:text-zinc-900"}`}>Keep current spend</button>
              <button type="button" aria-pressed={protectedRunway} onClick={() => selectScenario(true)} className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-all ${protectedRunway ? "bg-[#008060] text-white" : "text-zinc-500 hover:text-zinc-900"}`}>Protect the runway</button>
            </div>
          </div>

          <div className="overflow-hidden rounded-[34px] bg-[#0b1220] p-5 text-white shadow-[0_35px_100px_rgba(0,0,0,.18)] md:p-8">
            <div className="flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center sm:justify-between">
              <div><span className="text-xs font-semibold uppercase tracking-[0.13em] text-zinc-500">Cloud Runner</span><strong className="mt-2 block text-2xl font-semibold md:text-3xl">Will stock last until the shipment arrives?</strong></div>
              <Pill tone={protectedRunway ? "green" : "orange"}>{protectedRunway ? "Protected" : "Gap ahead"}</Pill>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              <DarkStat label="Available" value="186" />
              <DarkStat label="Incoming" value="72" />
              <DarkStat label="Paid pressure" value={protectedRunway ? "−18%" : "+24%"} />
            </div>

            <div className="relative mt-8 h-[310px] overflow-hidden rounded-[26px] border border-white/10 bg-gradient-to-b from-white/[0.04] to-transparent p-5 md:p-7">
              <svg viewBox="0 0 900 300" role="img" aria-label="Illustrative stock runway until replenishment" className="h-full w-full">
                <g stroke="rgba(255,255,255,.08)" strokeWidth="1"><path d="M45 55H855"/><path d="M45 120H855"/><path d="M45 185H855"/><path d="M45 250H855"/><path d="M45 35V260"/><path d="M205 35V260"/><path d="M365 35V260"/><path d="M525 35V260"/><path d="M685 35V260"/><path d="M845 35V260"/></g>
                <path d={protectedRunway ? "M45 70 C200 95 330 120 455 145 C585 169 700 193 835 205" : "M45 70 C200 100 330 135 455 175 C585 215 700 250 835 270"} fill="none" stroke={protectedRunway ? "#6ee7a8" : "#fdba74"} strokeWidth="8" strokeLinecap="round" />
                <line x1="760" y1="35" x2="760" y2="260" stroke="#60a5fa" strokeWidth="3" strokeDasharray="8 8" />
                <circle cx={protectedRunway ? "760" : "650"} cy={protectedRunway ? "194" : "238"} r="9" fill={protectedRunway ? "#6ee7a8" : "#fdba74"} />
              </svg>
              <div className="absolute left-7 top-7 rounded-full bg-black/35 px-3 py-1.5 text-xs font-semibold text-white/70 backdrop-blur">Inventory runway</div>
              <div className="absolute bottom-6 right-6 max-w-[260px] rounded-2xl border border-white/10 bg-black/55 p-4 backdrop-blur-xl">
                <span className={`text-xs font-semibold uppercase tracking-[0.12em] ${protectedRunway ? "text-emerald-300" : "text-orange-300"}`}>{protectedRunway ? "Shipment reached" : "Stockout risk"}</span>
                <strong className="mt-2 block text-lg">{protectedRunway ? "Inventory bridges the gap." : "Demand reaches the limit first."}</strong>
              </div>
            </div>

            <p className="mt-6 text-sm leading-relaxed text-zinc-500">Illustrative scenario. Recommendations only appear when Northstar has enough connected evidence to support them.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="border-t border-zinc-300 pt-4"><span className="text-sm text-zinc-500">{label}</span><strong className="mt-2 block text-3xl font-bold tracking-[-0.04em]">{value}</strong></div>;
}

function DarkStat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><span className="text-xs text-zinc-500">{label}</span><strong className="mt-2 block text-2xl font-bold">{value}</strong></div>;
}
