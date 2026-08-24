"use client";

import { useState } from "react";
import { Brand } from "@/modules/shell/components/Brand";
import { NavIcon } from "@/modules/shell/components/NavIcon";
import { navGroups } from "@/modules/shell/navigation";
import { trackLandingEvent } from "../analytics";
import { Pill } from "./LandingPrimitives";

const priorities = [
  {
    title: "Protect Cloud Runner until restock",
    detail: "The campaign is strong. Stock is the limit.",
    action: "REDUCE 18%",
    tone: "reduce",
    reason: "Keep UGC Hook 03 active and move incremental spend toward Trail Pro while Cloud Runner waits for replenishment.",
  },
  {
    title: "Give Trail Pro more budget",
    detail: "Healthy stock and steady demand leave room to grow.",
    action: "SCALE 14%",
    tone: "scale",
    reason: "28 days of projected cover and stable paid performance leave room for more demand.",
  },
  {
    title: "Refresh Product Demo 07",
    detail: "The product is healthy. The ad is getting tired.",
    action: "REFRESH",
    tone: "hold",
    reason: "The product can support demand, but attention is fading. Test a new hook before adding more budget.",
  },
] as const;

export function ProductShowcase() {
  const [selected, setSelected] = useState<number | null>(0);

  const review = (index: number) => {
    setSelected((current) => (current === index ? null : index));
    trackLandingEvent("product_demo_review_click", { priority: index + 1 });
  };

  return (
    <section className="bg-white py-24 text-zinc-950 md:py-32" data-track-view="product_workspace_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid items-end gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <Pill className="mb-6 border-zinc-300 bg-zinc-100 text-zinc-700">The Northstar AI workspace</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[78px] lg:leading-[0.95]">Open Northstar. See what matters today.</h2>
          </div>
          <p className="max-w-2xl text-lg leading-relaxed text-zinc-600 md:text-xl lg:justify-self-end">The AI has already compared the store, inventory, campaign, and creative context. Your priorities show up first; open one when you want to inspect why.</p>
        </div>

        <div className="mt-14 overflow-hidden rounded-[34px] border border-zinc-200 bg-[#0d1117] shadow-[0_35px_100px_rgba(0,0,0,.18)]" aria-label="Northstar workspace preview using illustrative merchant data">
          <div className="grid min-h-[760px] lg:grid-cols-[250px_1fr]">
            <aside className="border-b border-white/10 bg-[#0a0d12] p-5 text-white lg:border-b-0 lg:border-r">
              <div className="flex items-center justify-between"><Brand href="#top" /><Pill>AI workspace</Pill></div>
              <div className="mt-7 rounded-2xl border border-white/10 bg-white/[0.04] p-4"><small className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">Workspace</small><strong className="mt-2 block text-sm">Threshold Footwear</strong><span className="mt-1 block truncate text-xs text-zinc-600">threshold-footwear.myshopify.com</span></div>
              <nav className="mt-6 space-y-5" aria-label="Northstar workspace preview navigation">
                {navGroups.map((group) => (
                  <div key={group.label}><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">{group.label}</span><div className="mt-2 space-y-1">{group.items.slice(0,4).map((item) => <div className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${item.label === "Overview" ? "bg-white text-zinc-950" : "text-zinc-500"}`} key={item.href}><NavIcon name={item.icon} /><b className="text-xs">{item.label}</b></div>)}</div></div>
                ))}
              </nav>
              <div className="mt-8 space-y-2 border-t border-white/10 pt-5 text-xs text-zinc-500">
                <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[#5e806f]" /> Shopify</span>
                <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[#5e806f]" /> Meta Ads</span>
                <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[#5e806f]" /> TikTok Ads</span>
              </div>
            </aside>

            <div className="bg-[#f6f7f8] text-zinc-950">
              <div className="flex flex-col gap-3 border-b border-zinc-200 bg-white px-6 py-5 md:flex-row md:items-center md:justify-between"><div><span className="text-xs text-zinc-500">Threshold Footwear · illustrative data</span><strong className="mt-1 block text-lg">Today</strong></div><Pill className="border-zinc-200 bg-zinc-100 text-zinc-600">AI analysis ready</Pill></div>

              <main className="p-5 md:p-7 lg:p-9">
                <header><span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">Your priorities</span><h3 className="mt-3 text-3xl font-bold tracking-[-0.04em] md:text-4xl">Three things deserve your attention.</h3><p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-600">Northstar AI sorts the noise into a short list of actions so you can start with the decision, not the dashboard.</p></header>

                <div className="mt-7 grid gap-3 md:grid-cols-3"><WorkspaceMetric label="Paid spend · 7d" value="EGP 82.4K" /><WorkspaceMetric label="Revenue · 7d" value="EGP 326K" /><WorkspaceMetric label="Products needing attention" value="14" /></div>

                <div className="mt-7 grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
                  <section className="overflow-hidden rounded-[26px] border border-zinc-200 bg-white">
                    <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4"><strong className="text-sm">What to do next</strong><Pill className="border-zinc-200 bg-zinc-100 text-zinc-500">Illustrative</Pill></div>
                    {priorities.map((item, index) => (
                      <div className="border-b border-zinc-100 p-5 last:border-b-0" key={item.title}>
                        <div className="grid gap-4 md:grid-cols-[1fr_auto_auto] md:items-center"><div><strong className="text-base">{item.title}</strong><span className="mt-1 block text-sm text-zinc-500">{item.detail}</span></div><strong className={`text-sm ${item.tone === "scale" ? "text-emerald-700" : item.tone === "reduce" ? "text-orange-700" : "text-zinc-700"}`}>{item.action}</strong><button type="button" aria-expanded={selected === index} onClick={() => review(index)} className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold transition-colors hover:bg-zinc-50">{selected === index ? "Hide why" : "See why"}</button></div>
                        {selected === index ? <RecommendationReasoning item={item} /> : null}
                      </div>
                    ))}
                  </section>

                  <aside className="rounded-[26px] bg-[#111827] p-6 text-white"><span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">Focus product</span><strong className="mt-2 block text-2xl">Cloud Runner</strong><div className="mt-8"><strong className="text-6xl font-bold tracking-[-0.06em]">6.8d</strong><span className="mt-2 block text-sm text-zinc-400">stock left at current pace</span></div><div className="mt-8 space-y-4 border-t border-white/10 pt-6"><MiniFact label="Campaign" value="4.2× return" /><MiniFact label="Best ad" value="Hook 03" /><MiniFact label="New stock" value="11 days" /></div></aside>
                </div>
              </main>
            </div>
          </div>
        </div>
        <p className="mt-5 text-sm leading-relaxed text-zinc-500">Illustrative merchant data is used to show how Northstar AI turns connected store and ad signals into a reviewable recommendation.</p>
      </div>
    </section>
  );
}

function WorkspaceMetric({ label, value }: { label: string; value: string }) { return <article className="rounded-2xl border border-zinc-200 bg-white p-4"><span className="text-xs text-zinc-500">{label}</span><strong className="mt-2 block text-2xl font-bold tracking-[-0.04em]">{value}</strong></article>; }
function MiniFact({ label, value }: { label: string; value: string }) { return <div className="flex items-center justify-between gap-4"><span className="text-sm text-zinc-500">{label}</span><strong className="text-sm">{value}</strong></div>; }
function RecommendationReasoning({ item }: { item: (typeof priorities)[number] }) { return <div className="mt-4 rounded-2xl bg-zinc-50 p-4"><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Why Northstar AI is saying this</span><strong className="mt-2 block text-sm leading-relaxed text-zinc-800">{item.reason}</strong></div>; }
