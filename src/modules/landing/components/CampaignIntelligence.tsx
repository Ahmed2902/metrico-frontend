import { FeatureCard, MetricCard, Pill, SectionHeading } from "./LandingPrimitives";

const benefits = ["Protect margin", "Move budget faster", "Avoid scaling into a stockout"] as const;

export function CampaignIntelligence() {
  return (
    <section className="relative overflow-hidden bg-[#09090B] py-24 text-white md:py-32" data-track-view="campaign_intelligence_view">
      <div className="pointer-events-none absolute right-[-12%] top-[12%] h-[520px] w-[520px] rounded-full bg-blue-600/10 blur-[160px]" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-[1460px] items-center gap-12 px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 lg:px-9">
        <div>
          <SectionHeading
            eyebrow="Smarter budget allocation"
            title={<>Scale the winners that can <span className="text-zinc-500">actually support more demand.</span></>}
            copy="A good ROAS is not the finish line. Northstar checks whether the promoted product can absorb more demand before you put more money behind it."
          />
          <div className="mt-8 flex flex-wrap gap-2">
            {benefits.map((benefit) => <Pill key={benefit} tone="blue">{benefit}</Pill>)}
          </div>
          <p className="mt-8 max-w-xl text-sm leading-relaxed text-zinc-500 md:text-base">
            Supporting campaign details — objective, optimization state, product mapping, and signal maturity — stay available as evidence instead of dominating the first read.
          </p>
        </div>

        <FeatureCard
          tone="blue"
          eyebrow={<div className="flex items-center justify-between gap-4"><Pill tone="blue">Budget opportunity</Pill><Pill>Illustrative</Pill></div>}
          title="Move the next dollar toward the safer winner."
          copy="Cloud Runner is still performing. Trail Pro simply has more room to take the next increment of demand."
        >
          <div className="grid gap-3 md:grid-cols-2">
            <AllocationCard action="REDUCE" tone="orange" product="Cloud Runner" value="−18%" detail="Strong demand · 6.8 days cover" />
            <AllocationCard action="SCALE" tone="green" product="Trail Pro" value="+14%" detail="Healthy demand · 28 days cover" />
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <MetricCard label="Campaign" value="4.2×" detail="ROAS remains strong" />
            <MetricCard label="Purchases" value="31" detail="7-day attributed" />
            <MetricCard label="Mapping" value="High" detail="product confidence" trend="Stable" trendTone="green" />
          </div>

          <div className="mt-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.07] p-5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-200">The outcome</span>
            <strong className="mt-2 block text-xl font-semibold text-white md:text-2xl">Keep the demand. Change where the next dollar goes.</strong>
          </div>
        </FeatureCard>
      </div>
    </section>
  );
}

function AllocationCard({
  action,
  tone,
  product,
  value,
  detail,
}: {
  action: string;
  tone: "green" | "orange";
  product: string;
  value: string;
  detail: string;
}) {
  return (
    <article className="rounded-2xl border border-white/10 bg-black/25 p-5 transition-all duration-200 hover:border-zinc-700">
      <div className="flex items-center justify-between gap-3">
        <Pill tone={tone}>{action}</Pill>
        <strong className="text-3xl font-extrabold tracking-[-0.045em] text-white">{value}</strong>
      </div>
      <div className="mt-8 flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-zinc-100 to-zinc-400" aria-hidden="true">
          <i className="h-4 w-7 -rotate-12 rounded-[60%_20%_35%_40%] bg-zinc-800" />
        </span>
        <div>
          <strong className="block text-base font-semibold text-white">{product}</strong>
          <span className="mt-0.5 block text-sm text-zinc-500">{detail}</span>
        </div>
      </div>
    </article>
  );
}
