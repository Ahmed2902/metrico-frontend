import { FeatureCard, Pill, SectionHeading } from "./LandingPrimitives";

const values = [
  {
    tone: "green" as const,
    eyebrow: "Inventory-aware growth",
    title: "Sell more without running out.",
    copy: "See when demand is outrunning inventory before a winning campaign creates a stockout or fulfillment problem.",
    pills: ["Inventory runway", "Replenishment timing"],
  },
  {
    tone: "blue" as const,
    eyebrow: "Smarter allocation",
    title: "Put budget behind safer winners.",
    copy: "Compare paid performance with product capacity so the next dollar goes where it can create real revenue.",
    pills: ["Campaign performance", "Product capacity"],
  },
  {
    tone: "violet" as const,
    eyebrow: "Creative clarity",
    title: "Know what deserves another test.",
    copy: "Separate creative fatigue from product constraints and weak evidence before you scale, refresh, or cut spend.",
    pills: ["Creative fatigue", "Signal confidence"],
  },
] as const;

const steps = [
  ["01", "Connect the signals", "Shopify gives Northstar the store reality. Meta — and TikTok as it rolls out — provide the paid-demand context."],
  ["02", "See the constraint", "Northstar connects the promoted product, campaign, creative, inventory runway, and signal quality without flattening them into one metric."],
  ["03", "Choose the next move", "Scale, hold, reduce, pause, test, or collect more data with the supporting evidence available when you need it."],
] as const;

export function ValueProps() {
  return (
    <section id="product" className="bg-zinc-950 py-24 text-white md:py-32" data-track-view="value_props_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <SectionHeading
          eyebrow="What Northstar helps you do"
          title={<>Make better growth decisions <span className="text-zinc-500">without losing the business context.</span></>}
          copy="Northstar brings store operations, paid acquisition, and creative performance into one decision layer — then keeps the first answer simple."
        />

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {values.map((value) => (
            <FeatureCard key={value.title} tone={value.tone} eyebrow={<Pill tone={value.tone}>{value.eyebrow}</Pill>} title={value.title} copy={value.copy}>
              <div className="flex flex-wrap gap-2">
                {value.pills.map((pill) => <Pill key={pill}>{pill}</Pill>)}
              </div>
            </FeatureCard>
          ))}
        </div>

        <div id="how-it-works" className="mt-28 grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <Pill className="mb-6">How it works</Pill>
            <h2 className="text-4xl font-bold tracking-[-0.045em] text-white md:text-5xl">Three signals. One clearer next move.</h2>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400 md:text-lg">
              The detail is there when you need it. The landing decision stays focused on what should change next and why.
            </p>
            <div className="mt-9 space-y-3">
              {steps.map(([index, title, copy]) => (
                <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition-all duration-200 hover:border-zinc-700 hover:bg-white/[0.05]">
                  <div className="flex gap-4">
                    <span className="pt-1 text-xs font-bold text-zinc-600">{index}</span>
                    <div>
                      <strong className="text-lg font-semibold text-white">{title}</strong>
                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-400 md:text-base">{copy}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <FeatureCard tone="blue" title="See the recommendation before the spreadsheet." copy="Top-level actions come first. Supporting evidence stays one layer deeper instead of competing for attention.">
            <div className="space-y-3">
              <DecisionRow action="SCALE" tone="green" title="Trail Pro" detail="Healthy demand · 28 days inventory cover" value="+14%" />
              <DecisionRow action="REDUCE" tone="orange" title="Cloud Runner" detail="Strong performance · 6.8 days inventory cover" value="−18%" />
              <DecisionRow action="KEEP" tone="violet" title="UGC · Hook 03" detail="Creative is working; inventory is the constraint" value="Creative" />
            </div>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-5">
              <Pill>Explain why</Pill>
              <Pill>View evidence</Pill>
              <Pill>Compare products</Pill>
            </div>
          </FeatureCard>
        </div>
      </div>
    </section>
  );
}

function DecisionRow({
  action,
  tone,
  title,
  detail,
  value,
}: {
  action: string;
  tone: "green" | "orange" | "violet";
  title: string;
  detail: string;
  value: string;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-black/25 p-4 transition-all duration-200 hover:border-zinc-700 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <Pill tone={tone}>{action}</Pill>
        <div>
          <strong className="block text-base font-semibold text-white">{title}</strong>
          <span className="mt-0.5 block text-sm text-zinc-500">{detail}</span>
        </div>
      </div>
      <strong className="text-xl font-bold tracking-tight text-white">{value}</strong>
    </div>
  );
}
