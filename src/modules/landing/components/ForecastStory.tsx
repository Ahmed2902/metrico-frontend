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
              Northstar AI sees the gap before it happens, then shows how a smaller budget change can bridge the product to the next shipment.
            </p>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              <Stat label="Stock at current pace" value="6.8 days" />
              <Stat label="Next shipment" value="11 days" />
            </div>

            <div className="mt-8 grid w-full max-w-[440px] grid-cols-2 rounded-full border border-zinc-300 bg-white p-1.5 shadow-sm" role="group" aria-label="Inventory runway scenario">
              <ScenarioButton active={!protectedRunway} label="Current pace" onClick={() => selectScenario(false)} />
              <ScenarioButton active={protectedRunway} label="Protect the runway" onClick={() => selectScenario(true)} green />
            </div>
          </div>

          <div className="overflow-hidden rounded-[34px] bg-[#111827] p-5 text-white shadow-[0_35px_100px_rgba(0,0,0,.18)] md:p-8">
            <div className="flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.13em] text-zinc-500">Cloud Runner</span>
                <strong className="mt-2 block text-2xl font-semibold md:text-3xl">Will stock last until the shipment arrives?</strong>
              </div>
              <Pill tone={protectedRunway ? "green" : "orange"}>{protectedRunway ? "Runway protected" : "Gap ahead"}</Pill>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              <DarkStat label="Available" value="186" />
              <DarkStat label="Incoming" value="72" />
              <DarkStat label="Paid pressure" value={protectedRunway ? "−18%" : "+24%"} />
            </div>

            <RunwayVisual protectedRunway={protectedRunway} />

            <p className="mt-6 text-sm leading-relaxed text-zinc-500">Illustrative scenario. Northstar AI only recommends a move when the connected evidence is strong enough to support it.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ScenarioButton({ active, label, onClick, green = false }: { active: boolean; label: string; onClick: () => void; green?: boolean }) {
  const background = active ? (green ? "#315a49" : "#111111") : "transparent";
  const color = active ? "#ffffff" : "#3f3f46";
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="min-w-0 rounded-full px-4 py-3 text-sm font-semibold leading-none transition-all duration-200 hover:bg-zinc-100 sm:px-5"
      style={{ background, color }}
    >
      <span className="block truncate" style={{ color }}>{label}</span>
    </button>
  );
}

function RunwayVisual({ protectedRunway }: { protectedRunway: boolean }) {
  const coverPosition = protectedRunway ? 86 : 62;
  const shipmentPosition = 86;
  return (
    <div className="mt-8 rounded-[26px] border border-white/10 bg-[#0c1424] p-5 md:p-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">Inventory runway</span>
          <strong className="mt-2 block text-xl font-semibold">{protectedRunway ? "Bridge demand to the shipment." : "Demand reaches the limit first."}</strong>
        </div>
        <span className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${protectedRunway ? "border-[#567565]/30 bg-[#28493b]/35 text-[#bdd0c6]" : "border-orange-400/25 bg-orange-400/10 text-orange-200"}`}>
          {protectedRunway ? "Protected scenario" : "Current scenario"}
        </span>
      </div>

      <div className="mt-10">
        <div className="relative h-20">
          <div className="absolute left-0 right-0 top-8 h-3 rounded-full bg-white/[0.08]" />
          <div
            className={`absolute left-0 top-8 h-3 rounded-full transition-all duration-500 ${protectedRunway ? "bg-[#5e806f]" : "bg-[#f6ad55]"}`}
            style={{ width: `${coverPosition}%` }}
          />

          <div className="absolute top-0 -translate-x-1/2" style={{ left: `${coverPosition}%` }}>
            <span className={`block whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${protectedRunway ? "bg-[#5e806f] text-white" : "bg-[#f6ad55] text-[#2a1705]"}`}>
              {protectedRunway ? "Stock lasts" : "Stock limit"}
            </span>
            <span className={`mx-auto mt-2 block h-8 w-px ${protectedRunway ? "bg-[#5e806f]" : "bg-[#f6ad55]"}`} />
          </div>

          <div className="absolute top-0 -translate-x-1/2" style={{ left: `${shipmentPosition}%` }}>
            <span className="block whitespace-nowrap rounded-full border border-white/15 bg-[#111827] px-3 py-1.5 text-xs font-semibold text-white">Shipment · day 11</span>
            <span className="mx-auto mt-2 block h-8 w-px bg-white/30" />
          </div>
        </div>

        <div className="mt-2 flex justify-between text-xs text-zinc-500"><span>Today</span><span>Day 14</span></div>
      </div>

      <div className={`mt-7 rounded-[22px] border p-5 ${protectedRunway ? "border-[#567565]/25 bg-[#28493b]/20" : "border-orange-400/20 bg-orange-400/[0.06]"}`}>
        <span className={`text-xs font-semibold uppercase tracking-[0.12em] ${protectedRunway ? "text-[#a9c0b5]" : "text-orange-200"}`}>{protectedRunway ? "Runway protected" : "Stockout risk"}</span>
        <strong className="mt-2 block text-lg leading-snug md:text-xl">{protectedRunway ? "The smaller spend adjustment carries the product to replenishment." : "At the current pace, demand outruns available stock before replenishment."}</strong>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="border-t border-zinc-300 pt-4"><span className="text-sm text-zinc-500">{label}</span><strong className="mt-2 block text-3xl font-bold tracking-[-0.04em]">{value}</strong></div>;
}

function DarkStat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><span className="text-xs text-zinc-500">{label}</span><strong className="mt-2 block text-2xl font-bold">{value}</strong></div>;
}
