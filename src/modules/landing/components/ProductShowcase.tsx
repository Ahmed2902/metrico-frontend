"use client";

import { useState } from "react";
import { Brand } from "@/modules/shell/components/Brand";
import { NavIcon } from "@/modules/shell/components/NavIcon";
import { navGroups, primaryNav } from "@/modules/shell/navigation";
import { trackLandingEvent } from "../analytics";
import { Pill } from "./LandingPrimitives";

const findings = [
  {
    title: "Campaign efficiency weakened",
    detail: "Spend increased while Meta-attributed ROAS and CTR fell versus the comparison period.",
    severity: "HIGH",
    tone: "warn",
    reason: "Observed drivers: spend +29%, Meta ROAS −21%, CTR −17%, CPM +12%. Suggested investigation: review audience and creative delivery before increasing spend.",
  },
  {
    title: "Strong Shopify product has low mapped paid exposure",
    detail: "Exact product mappings show a smaller share of Meta spend than the product's Shopify revenue share.",
    severity: "OPPORTUNITY",
    tone: "good",
    reason: "This is a candidate for a controlled paid-traffic test when the product mapping, currency, and economics evidence required for the comparison are available. It is not labeled a high-CVR winner without storefront event evidence.",
  },
  {
    title: "Product-ad mapping needs review",
    detail: "Several ads point to the product through shared or ambiguous mapping evidence rather than an exact product relationship.",
    severity: "DATA QUALITY",
    tone: "neutral",
    reason: "Metrico keeps shared or ambiguous exposure separate instead of silently allocating it as exact product spend. Review the target evidence or confirm a mapping before using it in product-level economics.",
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
            <Pill className="mb-6 border-zinc-300 bg-zinc-100 text-zinc-700">The Metrico decision workspace</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[78px] lg:leading-[0.95]">Start with the finding. Drill into the evidence.</h2>
          </div>
          <p className="max-w-2xl text-lg leading-relaxed text-zinc-600 md:text-xl lg:justify-self-end">The V1 workspace is built around historical decisions, not a wall of charts: source-labeled metrics, explicit caveats, ranked findings, and direct paths into the campaign, product, or mapping evidence.</p>
        </div>

        <div className="mt-14 overflow-hidden rounded-[34px] border border-zinc-200 bg-[#0d1117] shadow-[0_35px_100px_rgba(0,0,0,.18)]" aria-label="Metrico V1 workspace preview using illustrative historical data">
          <div className="grid min-h-[760px] lg:grid-cols-[264px_1fr]">
            <aside className="border-b border-white/10 bg-[#090d0b] p-5 text-white lg:border-b-0 lg:border-r">
              <div className="flex items-center justify-between"><Brand href="#top" tone="light" /><Pill>V1</Pill></div>
              <div className="mt-7 rounded-2xl border border-white/10 bg-white/[0.04] p-4"><small className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">Workspace</small><strong className="mt-2 block text-sm">Threshold Footwear</strong><span className="mt-1 block truncate text-xs text-zinc-600">Illustrative merchant</span></div>
              <nav className="mt-6 space-y-5" aria-label="Metrico workspace preview navigation">
                <div><div className="mt-2 space-y-1">{primaryNav.map((item) => <PreviewNav key={item.href} item={item} active />)}</div></div>
                {navGroups.map((group) => <div key={group.label}><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">{group.label}</span><div className="mt-2 space-y-1">{group.items.slice(0,4).map((item) => <PreviewNav key={item.href} item={item} />)}</div></div>)}
              </nav>
              <div className="mt-8 space-y-2 border-t border-white/10 pt-5 text-xs text-zinc-500">
                <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[#6bc598]" /> Shopify · business truth</span>
                <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[#729ee8]" /> Meta · attributed evidence</span>
              </div>
            </aside>

            <div className="bg-[#f6f7f5] text-zinc-950">
              <div className="flex flex-col gap-3 border-b border-zinc-200 bg-white px-6 py-5 md:flex-row md:items-center md:justify-between"><div><span className="text-xs text-zinc-500">Threshold Footwear · illustrative historical data</span><strong className="mt-1 block text-lg">Decision feed</strong></div><Pill className="border-zinc-200 bg-zinc-100 text-zinc-600">Evidence through Aug 31</Pill></div>

              <main className="p-5 md:p-7 lg:p-9">
                <header><span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">Needs attention</span><h3 className="mt-3 text-3xl font-bold tracking-[-0.04em] md:text-4xl">Three findings deserve review.</h3><p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-600">Each one shows what happened, why Metrico flagged it, and where to inspect the source evidence.</p></header>

                <div className="mt-7 grid gap-3 md:grid-cols-4"><WorkspaceMetric source="Shopify" label="Net revenue" value="EGP 326K" /><WorkspaceMetric source="Meta" label="Paid spend" value="EGP 82.4K" /><WorkspaceMetric source="Meta" label="Provider ROAS" value="3.4×" /><WorkspaceMetric source="Metrico" label="Open findings" value="3" /></div>

                <div className="mt-7 grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
                  <section className="overflow-hidden rounded-[26px] border border-zinc-200 bg-white">
                    <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4"><strong className="text-sm">Decision feed</strong><Pill className="border-zinc-200 bg-zinc-100 text-zinc-500">Illustrative</Pill></div>
                    {findings.map((item, index) => <div className="border-b border-zinc-100 p-5 last:border-b-0" key={item.title}><div className="grid gap-4 md:grid-cols-[1fr_auto_auto] md:items-center"><div><strong className="text-base">{item.title}</strong><span className="mt-1 block text-sm leading-relaxed text-zinc-500">{item.detail}</span></div><strong className={item.tone === "good" ? "text-sm text-emerald-700" : item.tone === "warn" ? "text-sm text-amber-700" : "text-sm text-zinc-600"}>{item.severity}</strong><button type="button" aria-expanded={selected === index} onClick={() => review(index)} className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold transition-colors hover:bg-zinc-50">{selected === index ? "Hide evidence" : "View evidence"}</button></div>{selected === index ? <RecommendationReasoning item={item} /> : null}</div>)}
                  </section>

                  <aside className="rounded-[26px] bg-[#111713] p-6 text-white"><span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">Evidence contract</span><strong className="mt-2 block text-2xl">Every conclusion has a boundary.</strong><div className="mt-8 space-y-4 border-t border-white/10 pt-6"><MiniFact label="Shopify" value="Business truth" /><MiniFact label="Meta" value="Provider attribution" /><MiniFact label="Mappings" value="Exact / shared / unmapped" /><MiniFact label="Inventory" value="Observed store evidence" /></div><p className="mt-8 text-sm leading-relaxed text-zinc-400">If history, mapping, costs, inventory, currency, or source evidence required by a calculation is unavailable, Metrico leaves the affected conclusion unavailable instead of substituting a precise-looking answer.</p></aside>
                </div>
              </main>
            </div>
          </div>
        </div>
        <p className="mt-5 text-sm leading-relaxed text-zinc-500">Illustrative historical values demonstrate the V1 interaction model. Production routes use real connected data or explicit unavailable/partial states.</p>
      </div>
    </section>
  );
}

function PreviewNav({ item, active = false }: { item: { label: string; icon: Parameters<typeof NavIcon>[0]["name"] }; active?: boolean }) {
  return <div className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${active ? "bg-white text-zinc-950" : "text-zinc-500"}`}><NavIcon name={item.icon} /><b className="text-xs">{item.label}</b></div>;
}
function WorkspaceMetric({ source, label, value }: { source: string; label: string; value: string }) { return <article className="rounded-2xl border border-zinc-200 bg-white p-4"><span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-400">{source}</span><span className="mt-3 block text-xs text-zinc-500">{label}</span><strong className="mt-2 block text-2xl font-bold tracking-[-0.04em]">{value}</strong></article>; }
function MiniFact({ label, value }: { label: string; value: string }) { return <div className="flex items-center justify-between gap-4"><span className="text-sm text-zinc-500">{label}</span><strong className="text-sm">{value}</strong></div>; }
function RecommendationReasoning({ item }: { item: (typeof findings)[number] }) { return <div className="mt-4 rounded-2xl bg-zinc-50 p-4"><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Why Metrico flagged it</span><strong className="mt-2 block text-sm leading-relaxed text-zinc-800">{item.reason}</strong></div>; }
