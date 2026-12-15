"use client";

import { useId, useState } from "react";
import type { KeyboardEvent } from "react";

const tabs = ["Overview", "Decisions", "Advertising", "Products", "Storefront"] as const;
type DemoTab = (typeof tabs)[number];

const metrics = [
  { label: "Shopify revenue", value: "$182,430", change: "+8.4%" },
  { label: "TikTok spend", value: "$41,280", change: "+5.1%" },
  { label: "Contribution after ads", value: "$38,900", change: "+12.7%" },
  { label: "Blended MER", value: "4.42×", change: "+3.2%" },
];

const chart = [36, 42, 39, 51, 49, 58, 54, 64, 61, 72, 68, 78, 74, 86];

export function InteractiveProductDemo() {
  const [tab, setTab] = useState<DemoTab>("Overview");
  const demoId = useId();
  const tabId = (item: DemoTab) => `${demoId}-${item}`;
  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, item: DemoTab) {
    const index = tabs.indexOf(item);
    const next = event.key === "ArrowRight" ? tabs[(index + 1) % tabs.length]
      : event.key === "ArrowLeft" ? tabs[(index + tabs.length - 1) % tabs.length]
      : event.key === "Home" ? tabs[0] : event.key === "End" ? tabs[tabs.length - 1] : null;
    if (!next) return;
    event.preventDefault();
    setTab(next);
    document.getElementById(tabId(next))?.focus();
  }

  return (
    <div id="product" className="relative mt-16 w-full text-left sm:mt-20" data-track-view="product_walkthrough_view">
      <div className="metrico-demo-tabs-wrap">
          <div className="metrico-demo-tabs" role="tablist" aria-label="Interactive Metrico demo">
            {tabs.map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                id={tabId(item)}
                aria-controls={`${demoId}-panel`}
                aria-selected={tab === item}
                tabIndex={tab === item ? 0 : -1}
                onKeyDown={(event) => navigateTabs(event, item)}
                onClick={() => setTab(item)}
                className={tab === item ? "min-h-10 whitespace-nowrap rounded-full bg-[var(--lp-surface)] px-4 py-2 text-sm font-semibold text-[var(--lp-text)] shadow-sm" : "min-h-10 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium text-[var(--lp-text-2)] transition hover:text-[var(--lp-text)]"}
              >
                {item}
              </button>
            ))}
          </div>
      </div>
      <div className="relative overflow-hidden rounded-[12px] border border-[var(--lp-line)] bg-[var(--lp-surface)] shadow-[0_30px_100px_rgba(24,24,27,0.13)]" data-demo-shell>
        <div className="flex flex-col gap-4 bg-[#191b1c] px-5 py-4 text-white md:flex-row md:items-center md:justify-between md:px-7">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--lp-raised)] text-sm font-bold text-[var(--lp-text)]">m</span>
            <div><strong className="block text-sm">Illustrative Shopify store</strong><span className="text-xs text-[var(--lp-text-2)]">Sample workspace · last 30 days</span></div>
          </div>
          <span className="text-sm text-[var(--lp-text-2)]">Interactive preview</span>
        </div>

        <div className="grid min-h-[620px] lg:grid-cols-[220px_1fr]">
          <aside className="hidden border-r border-[var(--lp-line)] bg-[var(--lp-raised)] p-5 lg:block">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--lp-text-2)]">Workspace</span>
            <div className="mt-4 grid gap-1 text-sm">
              {tabs.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTab(item)}
                  className={tab === item ? "rounded-xl bg-[var(--lp-surface)] px-3 py-2.5 text-left font-semibold text-[var(--lp-text)] shadow-sm ring-1 ring-black/5" : "rounded-xl px-3 py-2.5 text-left font-medium text-[var(--lp-text-2)] hover:bg-[var(--lp-raised)] hover:text-[var(--lp-text)]"}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="mt-8 border-t border-[var(--lp-line)] pt-5"><span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--lp-text-2)]">Data health</span><DemoHealth label="Shopify" /><DemoHealth label="TikTok" /><DemoHealth label="Metrico Pixel" /></div>
          </aside>

          <div id={`${demoId}-panel`} role="tabpanel" aria-labelledby={tabId(tab)} tabIndex={0} className="p-5 md:p-8 lg:p-10">
            {tab === "Overview" ? <OverviewDemo /> : null}
            {tab === "Decisions" ? <DecisionsDemo /> : null}
            {tab === "Advertising" ? <AdvertisingDemo /> : null}
            {tab === "Products" ? <ProductsDemo /> : null}
            {tab === "Storefront" ? <StorefrontDemo /> : null}
          </div>
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-[var(--lp-text-2)]">Illustrative demo data · no live merchant information is used on this page.</p>
    </div>
  );
}

function OverviewDemo() {
  return <><DemoHeading eyebrow="Business pulse" title="Know what changed before you decide what to do." copy="Shopify truth, paid-media pressure, product economics, and first-party behavior in one operating view." /><div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map((item) => <DemoMetric key={item.label} {...item} />)}</div><div className="mt-5 grid gap-4 xl:grid-cols-[1.55fr_.85fr]"><div className="rounded-2xl border border-[var(--lp-line)] p-5"><div className="flex items-center justify-between"><div><span className="text-xs font-semibold text-[var(--lp-text-2)]">Performance trend</span><strong className="mt-1 block">Revenue vs paid pressure</strong></div><span className="rounded-full bg-[var(--lp-raised)] px-3 py-1 text-xs text-[var(--lp-text-2)]">30 days</span></div><MiniLineChart /></div><div className="rounded-2xl border border-[var(--lp-line)] p-5"><span className="text-xs font-semibold text-[var(--lp-text-2)]">What deserves attention</span><DemoDecision tone="warn" title="Checkout completion weakened" detail="Abandonment +11.2pp vs previous period" /><DemoDecision tone="good" title="Linen Shirt is underexposed" detail="18% revenue share · 7% mapped spend share" /></div></div></>;
}

function DecisionsDemo() {
  return <><DemoHeading eyebrow="Decision feed" title="Prioritized findings with evidence, not mystery scores." copy="Every recommendation carries its rule, concrete evidence, source, limitations, and a merchant-controlled next action." /><div className="mt-7 grid gap-4"><DecisionCard severity="HIGH" action="REDUCE" title="Campaign efficiency weakened while spend increased" copy="Spend rose 31% while Meta ROAS fell 27% and CPA increased 34%." evidence="Meta provider · 18.4k impressions · current vs comparison period" /><DecisionCard severity="HIGH" action="INVESTIGATE" title="Checkout completion weakened" copy="Observed checkout abandonment increased from 27.4% to 41.8%." evidence="Metrico Pixel + observed checkout completion · 486 checkout starts" /><DecisionCard severity="MEDIUM" action="TEST" title="Strong commerce contribution with low paid exposure" copy="Linen Shirt contributes 18% of product revenue but receives 7% of exact mapped TikTok spend." evidence="Shopify + exact Product × Ads mapping" /></div></>;
}

function AdvertisingDemo() {
  return <><DemoHeading eyebrow="Advertising" title="Understand delivery before changing budget." copy="Campaigns, ads, and creatives keep provider attribution explicit while Metrico compares the current period with its baseline." /><div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><DemoMetric label="Spend" value="$41.3k" change="+5.1%" /><DemoMetric label="Meta ROAS" value="3.18×" change="−8.7%" negative /><DemoMetric label="CPA" value="$27.40" change="+12.6%" negative /><DemoMetric label="CTR" value="1.86%" change="−4.2%" negative /></div><div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--lp-line)]"><table className="min-w-full text-left text-sm"><thead className="bg-[var(--lp-raised)] text-xs text-[var(--lp-text-2)]"><tr><th className="p-4">Campaign</th><th className="p-4">Spend</th><th className="p-4">ROAS</th><th className="p-4">CPA</th><th className="p-4">Signal</th></tr></thead><tbody><DemoAdRow name="Prospecting · Broad" spend="$18,420" roas="2.31×" cpa="$34.20" signal="Investigate" /><DemoAdRow name="Retargeting · 30d" spend="$9,870" roas="5.12×" cpa="$18.70" signal="Healthy" /><DemoAdRow name="New arrivals" spend="$7,240" roas="3.84×" cpa="$24.10" signal="Hold" /></tbody></table></div></>;
}

function ProductsDemo() {
  return <><DemoHeading eyebrow="Product intelligence" title="Connect demand, margin, inventory, and paid exposure." copy="Metrico keeps exact mappings exact and never divides shared ad spend across products without evidence." /><div className="mt-7 overflow-x-auto rounded-2xl border border-[var(--lp-line)]"><table className="min-w-full text-left text-sm"><thead className="bg-[var(--lp-raised)] text-xs text-[var(--lp-text-2)]"><tr><th className="p-4">Product</th><th className="p-4">Revenue</th><th className="p-4">Contribution</th><th className="p-4">Mapped spend</th><th className="p-4">Stock cover</th><th className="p-4">Signal</th></tr></thead><tbody><DemoProductRow name="Linen Shirt" revenue="$32,840" contribution="$13,910" spend="$2,890" cover="18.2d" signal="Test more exposure" /><DemoProductRow name="Everyday Tote" revenue="$21,630" contribution="$4,120" spend="$6,970" cover="24.4d" signal="Margin pressure" /><DemoProductRow name="Classic Trouser" revenue="$18,920" contribution="$8,660" spend="$4,120" cover="4.3d" signal="Protect stock" /></tbody></table></div></>;
}

function StorefrontDemo() {
  return <><DemoHeading eyebrow="First-party storefront" title="See where the buying journey actually leaks." copy="Metrico Pixel turns events into sessions, funnels, product behavior, landing-page performance, and Shopify-linked purchase evidence." /><div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><DemoMetric label="Sessions" value="18,492" change="+9.2%" /><DemoMetric label="View → cart" value="18.6%" change="−2.3pp" negative /><DemoMetric label="Cart abandonment" value="58.0%" change="+8.1pp" negative /><DemoMetric label="Checkout abandonment" value="38.2%" change="+6.7pp" negative /></div><div className="mt-5 rounded-2xl border border-[var(--lp-line)] p-5"><span className="text-xs font-semibold text-[var(--lp-text-2)]">Observed funnel</span><div className="mt-5 grid gap-3">{[["Sessions","18,492",100],["Product viewers","13,388",72],["Added to cart","2,490",34],["Checkout started","1,701",23],["Linked purchase","1,051",14]].map(([label,value,width]) => <div key={String(label)}><div className="mb-1.5 flex justify-between text-sm"><strong>{label}</strong><span className="text-[var(--lp-text-2)]">{value}</span></div><div className="h-2 rounded-full bg-[var(--lp-raised)]"><div className="h-2 rounded-full bg-[#355cde]" style={{ width: `${width}%` }} /></div></div>)}</div></div></>;
}

function DemoHeading({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) { return <div><span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lp-text-2)]">{eyebrow}</span><h2 className="mt-2 text-2xl font-semibold tracking-[-0.035em] md:text-3xl">{title}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--lp-text-2)]">{copy}</p></div>; }
function DemoMetric({ label, value, change, negative = false }: { label: string; value: string; change: string; negative?: boolean }) { return <div className="rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-surface)] p-4"><span className="text-xs font-medium text-[var(--lp-text-2)]">{label}</span><strong className="mt-2 block text-2xl tracking-[-0.035em]">{value}</strong><span className={`mt-1 block text-xs font-semibold ${negative ? "text-[#ff9d97]" : "text-[#6fcf97]"}`}>{change} vs prior</span></div>; }
function DemoHealth({ label }: { label: string }) { return <div className="mt-3 flex items-center justify-between text-xs"><span className="text-[var(--lp-text-2)]">{label}</span><span className="flex items-center gap-1.5 font-medium text-[var(--lp-text-2)]"><i className="h-1.5 w-1.5 rounded-full bg-[#6fcf97]" />Ready</span></div>; }
function DemoDecision({ tone, title, detail }: { tone: "warn" | "good"; title: string; detail: string }) { return <div className="mt-4 border-t border-[var(--lp-line)] pt-4"><span className={tone === "warn" ? "text-[10px] font-bold uppercase tracking-wider text-[var(--lp-warn)]" : "text-[10px] font-bold uppercase tracking-wider text-[#6fcf97]"}>{tone === "warn" ? "Investigate" : "Opportunity"}</span><strong className="mt-1 block text-sm">{title}</strong><small className="mt-1 block leading-5 text-[var(--lp-text-2)]">{detail}</small></div>; }
function DecisionCard({ severity, action, title, copy, evidence }: { severity: string; action: string; title: string; copy: string; evidence: string }) { return <div className="rounded-2xl border border-[var(--lp-line)] p-5"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#24282d] px-2.5 py-1 text-[10px] font-bold text-white">{severity}</span><span className="rounded-full bg-[var(--lp-raised)] px-2.5 py-1 text-[10px] font-bold text-[var(--lp-text-2)]">{action}</span></div><strong className="mt-3 block text-lg">{title}</strong><p className="mt-1.5 text-sm leading-6 text-[var(--lp-text-2)]">{copy}</p><small className="mt-3 block border-t border-[var(--lp-line)] pt-3 text-[var(--lp-text-2)]">{evidence}</small></div>; }
function DemoAdRow({ name, spend, roas, cpa, signal }: { name: string; spend: string; roas: string; cpa: string; signal: string }) { return <tr className="border-t border-[var(--lp-line)]"><td className="p-4 font-semibold">{name}</td><td className="p-4">{spend}</td><td className="p-4">{roas}</td><td className="p-4">{cpa}</td><td className="p-4"><span className="rounded-full bg-[var(--lp-raised)] px-2.5 py-1 text-xs font-semibold">{signal}</span></td></tr>; }
function DemoProductRow({ name, revenue, contribution, spend, cover, signal }: { name: string; revenue: string; contribution: string; spend: string; cover: string; signal: string }) { return <tr className="border-t border-[var(--lp-line)]"><td className="p-4 font-semibold">{name}</td><td className="p-4">{revenue}</td><td className="p-4">{contribution}</td><td className="p-4">{spend}</td><td className="p-4">{cover}</td><td className="p-4"><span className="rounded-full bg-[var(--lp-raised)] px-2.5 py-1 text-xs font-semibold">{signal}</span></td></tr>; }
function MiniLineChart() { const points = chart.map((value,index) => `${(index/(chart.length-1))*100},${100-value}`).join(" "); return <div className="mt-6 h-52 w-full"><svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible" aria-label="Illustrative revenue trend"><defs><linearGradient id="demo-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#355cde" stopOpacity=".18" /><stop offset="1" stopColor="#355cde" stopOpacity="0" /></linearGradient></defs><polygon points={`0,100 ${points} 100,100`} fill="url(#demo-fill)" /><polyline points={points} fill="none" stroke="#355cde" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" /></svg></div>; }
