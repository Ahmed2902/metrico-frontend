import { FeatureCard, Pill, SectionHeading } from "./LandingPrimitives";

export function CreativeIntelligence() {
  return (
    <section className="relative overflow-hidden bg-zinc-900 py-24 text-white md:py-32" data-track-view="creative_intelligence_view">
      <div className="pointer-events-none absolute left-[-10%] top-[10%] h-[500px] w-[500px] rounded-full bg-violet-600/10 blur-[150px]" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-[1460px] items-center gap-12 px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:px-9">
        <FeatureCard tone="violet" className="order-2 lg:order-1" title="Three creatives. Three different next moves." copy="Northstar keeps the answer prominent and the supporting signal secondary.">
          <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            <CreativeCard
              tone="green"
              action="KEEP"
              label="Winning UGC"
              title="UGC · Hook 03"
              metric="4.8× ROAS"
              detail="The asset is working. Inventory is the constraint."
              visual="ugc"
            />
            <CreativeCard
              tone="orange"
              action="REFRESH"
              label="Fatigue signal"
              title="Product Demo 07"
              metric="4.7 frequency"
              detail="Attention is fading while the product remains healthy."
              visual="demo"
            />
            <CreativeCard
              tone="violet"
              action="TEST MORE"
              label="Promising test"
              title="Founder Story 02"
              metric="38% completion"
              detail="Good early signal. Earn more evidence before scaling."
              visual="founder"
            />
          </div>
          <div className="mt-5 rounded-2xl border border-violet-400/20 bg-violet-400/[0.07] p-5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-violet-200">One clear question</span>
            <strong className="mt-2 block text-xl font-semibold leading-snug text-white md:text-2xl">Is the problem the creative, the product, or simply not enough evidence yet?</strong>
          </div>
        </FeatureCard>

        <div className="order-1 lg:order-2">
          <SectionHeading
            eyebrow="Creative intelligence"
            title={<>Keep the ads that win. <span className="text-zinc-500">Refresh the ones getting tired.</span></>}
            copy="Northstar separates creative quality from product constraints so you do not kill a winning ad because inventory is tight — or keep feeding spend to an exhausted asset."
          />
          <div className="mt-8 flex flex-wrap gap-2">
            <Pill tone="green">Keep winners</Pill>
            <Pill tone="orange">Catch fatigue</Pill>
            <Pill tone="violet">Test promising concepts</Pill>
          </div>
          <p className="mt-8 max-w-xl text-sm leading-relaxed text-zinc-500 md:text-base">
            CTR, frequency, completion, conversion signal, and product context stay behind the recommendation so the page feels like a decision tool instead of another reporting dashboard.
          </p>
        </div>
      </div>
    </section>
  );
}

function CreativeCard({
  tone,
  action,
  label,
  title,
  metric,
  detail,
  visual,
}: {
  tone: "green" | "orange" | "violet";
  action: string;
  label: string;
  title: string;
  metric: string;
  detail: string;
  visual: "ugc" | "demo" | "founder";
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-white/10 bg-black/25 transition-all duration-200 hover:-translate-y-1 hover:border-zinc-700">
      <CreativeVisual type={visual} />
      <div className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-500">{label}</span>
          <Pill tone={tone}>{action}</Pill>
        </div>
        <strong className="mt-4 block text-lg font-semibold text-white">{title}</strong>
        <strong className="mt-5 block text-2xl font-extrabold tracking-[-0.04em] text-white">{metric}</strong>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">{detail}</p>
      </div>
    </article>
  );
}

function CreativeVisual({ type }: { type: "ugc" | "demo" | "founder" }) {
  if (type === "demo") {
    return (
      <div className="relative h-44 overflow-hidden bg-gradient-to-br from-violet-950 via-zinc-900 to-zinc-950 p-5" aria-label="Illustrative product demo creative">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-violet-200">Product demo · 00:08</span>
        <div className="absolute bottom-7 left-1/2 h-14 w-32 -translate-x-1/2 -rotate-6 rounded-[60%_20%_35%_40%] bg-zinc-100 shadow-2xl shadow-violet-500/10">
          <i className="absolute bottom-[-7px] left-2 h-3 w-32 rounded-full bg-zinc-500" />
          <i className="absolute left-14 top-4 h-0.5 w-8 bg-zinc-400 shadow-[0_7px_0_#a1a1aa,0_14px_0_#a1a1aa]" />
        </div>
        <Pill tone="orange" className="absolute bottom-4 right-4">Seen 4.7×</Pill>
      </div>
    );
  }

  return (
    <div className={`relative h-44 overflow-hidden p-5 ${type === "ugc" ? "bg-gradient-to-br from-emerald-950 via-zinc-900 to-zinc-950" : "bg-gradient-to-br from-blue-950 via-zinc-900 to-zinc-950"}`} aria-label={type === "ugc" ? "Illustrative UGC creative" : "Illustrative founder story creative"}>
      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-300">{type === "ugc" ? "Paid social · UGC" : "New concept · Founder story"}</span>
      <div className="absolute bottom-0 left-5 h-32 w-24 overflow-hidden rounded-t-3xl bg-white/[0.06]">
        <i className="absolute left-1/2 top-5 h-10 w-10 -translate-x-1/2 rounded-full bg-[#d8b49c]" />
        <i className={`absolute bottom-[-26px] left-1/2 h-24 w-20 -translate-x-1/2 rounded-[42px_42px_12px_12px] ${type === "ugc" ? "bg-emerald-800" : "bg-blue-800"}`} />
      </div>
      <div className="absolute bottom-5 left-36 right-5">
        <strong className="block text-base font-semibold leading-snug text-white">{type === "ugc" ? "“These sold out last time.”" : "Why we built Cloud Runner."}</strong>
        <span className="mt-2 block text-xs text-zinc-400">{type === "ugc" ? "Fast hook · product visible immediately" : "Fresh story · first audience test"}</span>
      </div>
      <span className="absolute bottom-5 left-[86px] grid h-9 w-9 place-items-center rounded-full bg-white text-xs text-zinc-950 shadow-lg">▶</span>
    </div>
  );
}
