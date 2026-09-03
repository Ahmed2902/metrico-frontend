import type { ReactNode } from "react";
import { Pill } from "./LandingPrimitives";

const steps = [
  ["01", "Connect Shopify + Meta", "Bring business truth and paid-media evidence into the same historical workspace."],
  ["02", "See what changed", "Compare observed commerce and advertising performance without blending attribution models."],
  ["03", "Investigate with evidence", "Review deterministic risks and opportunities with the reason, source, and caveats attached."],
] as const;

export function ValueProps() {
  return (
    <section id="product" className="bg-[#f4f4ef] py-24 text-zinc-950 md:py-32" data-track-view="value_props_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="max-w-5xl">
          <Pill className="mb-6 border-zinc-300 bg-white text-zinc-700">Built for better growth decisions</Pill>
          <h2 className="text-5xl font-bold tracking-[-0.06em] text-zinc-950 sm:text-6xl md:text-7xl lg:text-[84px] lg:leading-[0.95]">See the evidence before you make the move.</h2>
          <p className="mt-7 max-w-3xl text-lg leading-relaxed text-zinc-600 md:text-xl">Stride turns historical Shopify + Meta data into a decision workspace where every conclusion keeps its source, comparison, and confidence.</p>
        </div>

        <div className="mt-16 grid gap-5 lg:grid-cols-12">
          <OutcomeCard
            className="bg-[#004c3f] text-white lg:col-span-7"
            icon="↗"
            eyebrow="Diagnose paid performance"
            title="Know why a campaign changed before you change the campaign."
            copy="Stride can surface observed efficiency deterioration and the historical drivers behind it—without pretending to know the future."
          >
            <div className="mt-10 grid gap-3 sm:grid-cols-2">
              <EvidenceCard label="Current period" headline="ROAS −21%" detail="Spend +29% · CTR −17%" />
              <EvidenceCard label="Suggested investigation" headline="Review delivery" detail="Audience + creative context" />
            </div>
          </OutcomeCard>

          <OutcomeCard
            className="bg-[#111827] text-white lg:col-span-5"
            icon="◒"
            eyebrow="Trust inventory only when you mean it"
            title="Inventory evidence is optional, not assumed."
            copy="If Shopify stock is not reliable, Stride can still show quantities diagnostically—but it will not use them to justify spend recommendations."
          >
            <div className="mt-10 rounded-[24px] border border-white/10 bg-white/[0.055] p-5">
              <span className="text-sm text-zinc-400">Inventory Intelligence</span>
              <strong className="mt-3 block text-3xl font-bold tracking-[-0.045em]">Disabled · Trusted · Unreliable</strong>
              <p className="mt-5 text-sm leading-relaxed text-zinc-400">The merchant chooses whether current quantities are safe to use as recommendation evidence.</p>
            </div>
          </OutcomeCard>

          <OutcomeCard
            className="bg-[#111713] text-white lg:col-span-12"
            icon="✦"
            eyebrow="Creative evidence"
            title="Separate a weak creative from a weak delivery context."
            copy="V1 looks for historical fatigue symptoms such as rising repeat exposure while engagement or efficiency weakens. It does not invent a predicted fatigue probability."
          >
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              <CreativeDecision label="UGC · Hook 03" state="STABLE" note="Efficiency holding" tone="keep" />
              <CreativeDecision label="Product Demo 07" state="REVIEW" note="Frequency up · CTR down" tone="refresh" />
              <CreativeDecision label="Founder Story 02" state="INSUFFICIENT DATA" note="Let evidence accumulate" tone="test" />
            </div>
          </OutcomeCard>
        </div>

        <div id="how-it-works" className="mt-28 border-t border-zinc-300 pt-14">
          <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-zinc-500">How it works</p>
              <h3 className="mt-4 text-4xl font-bold tracking-[-0.05em] text-zinc-950 md:text-5xl">From connected data to explainable action in three steps.</h3>
            </div>
            <div className="grid gap-8 md:grid-cols-3">
              {steps.map(([index, title, copy]) => (
                <article key={title}>
                  <span className="text-sm font-bold text-zinc-400">{index}</span>
                  <strong className="mt-5 block text-xl font-semibold tracking-tight text-zinc-950">{title}</strong>
                  <p className="mt-3 text-base leading-relaxed text-zinc-600">{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function OutcomeCard({ className, icon, eyebrow, title, copy, children }: { className: string; icon: string; eyebrow: string; title: string; copy: string; children: ReactNode }) {
  return <article className={`group relative overflow-hidden rounded-[32px] p-7 shadow-2xl shadow-black/10 transition-transform duration-300 hover:-translate-y-1 md:p-10 lg:p-12 ${className}`}><div className="flex items-start justify-between gap-6"><span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-65">{eyebrow}</span><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 text-xl font-semibold text-white" aria-hidden="true">{icon}</span></div><h3 className="mt-5 max-w-3xl text-4xl font-bold tracking-[-0.055em] md:text-5xl lg:text-6xl">{title}</h3><p className="mt-5 max-w-2xl text-base leading-relaxed opacity-75 md:text-lg">{copy}</p>{children}</article>;
}

function EvidenceCard({ label, headline, detail }: { label: string; headline: string; detail: string }) {
  return <div className="rounded-2xl border border-white/15 bg-white/[0.07] p-5"><span className="text-sm text-white/60">{label}</span><strong className="mt-5 block text-3xl tracking-[-0.045em]">{headline}</strong><span className="mt-2 block text-sm text-white/55">{detail}</span></div>;
}

function CreativeDecision({ label, state, note, tone }: { label: string; state: string; note: string; tone: "keep" | "refresh" | "test" }) {
  const stateClass = tone === "keep" ? "bg-[#95bf47] text-[#0b120d]" : tone === "refresh" ? "bg-[#f6ad55] text-[#2a1705]" : "bg-white text-[#111713]";
  return <div className="rounded-[24px] border border-white/10 bg-white/[0.045] p-5"><div className="flex h-28 items-end rounded-2xl border border-white/10 bg-[#0a0d0a] p-4"><div className="w-full"><span className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/45">Paid social</span><div className="mt-4 h-2 w-2/3 rounded-full bg-white/10" /><div className="mt-2 h-2 w-1/2 rounded-full bg-white/10" /></div></div><strong className="mt-5 block text-lg text-white">{label}</strong><div className="mt-3 flex items-center justify-between gap-3"><span className="text-sm text-white/55">{note}</span><b className={`rounded-full px-3 py-1.5 text-xs font-semibold ${stateClass}`}>{state}</b></div></div>;
}
