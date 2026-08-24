import { Pill } from "./LandingPrimitives";

export function CreativeIntelligence() {
  return (
    <section className="relative overflow-hidden bg-[#08070d] py-24 text-white md:py-32" data-track-view="creative_intelligence_view">
      <div className="pointer-events-none absolute left-[-10%] top-[12%] h-[560px] w-[560px] rounded-full bg-violet-700/20 blur-[180px]" aria-hidden="true" />
      <div className="pointer-events-none absolute right-[-8%] bottom-[-10%] h-[520px] w-[520px] rounded-full bg-blue-700/15 blur-[180px]" aria-hidden="true" />

      <div className="relative mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid items-end gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <Pill className="mb-6 border-white/15 bg-white/[0.05] text-zinc-200">Creative decisions</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[78px] lg:leading-[0.95]">
              Keep winners winning.
            </h2>
          </div>
          <p className="max-w-2xl text-lg leading-relaxed text-zinc-400 md:text-xl lg:justify-self-end">
            Know when an ad is still doing its job, when the audience is getting tired of it, and when a new idea deserves more room to prove itself.
          </p>
        </div>

        <div className="mt-16 grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
          <article className="overflow-hidden rounded-[34px] bg-gradient-to-br from-[#183c32] via-[#102920] to-[#0b1612] shadow-[0_35px_100px_rgba(0,0,0,.28)]">
            <div className="grid min-h-[560px] md:grid-cols-[0.9fr_1.1fr]">
              <div className="relative overflow-hidden bg-gradient-to-b from-[#4f826f] to-[#18372d] p-7">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/65">Paid social · UGC</span>
                <div className="absolute bottom-0 left-1/2 h-[390px] w-[260px] -translate-x-1/2 rounded-t-[90px] bg-black/10">
                  <span className="absolute left-1/2 top-14 h-24 w-24 -translate-x-1/2 rounded-full bg-[#d7b29a]" />
                  <span className="absolute bottom-[-45px] left-1/2 h-[270px] w-[220px] -translate-x-1/2 rounded-[100px_100px_20px_20px] bg-[#1f5b48]" />
                </div>
                <span className="absolute bottom-7 left-7 grid h-14 w-14 place-items-center rounded-full bg-white text-sm text-zinc-950 shadow-xl">▶</span>
              </div>
              <div className="flex flex-col justify-between p-7 md:p-10 lg:p-12">
                <div>
                  <Pill tone="green">KEEP</Pill>
                  <h3 className="mt-6 text-4xl font-bold tracking-[-0.05em] md:text-5xl">UGC · Hook 03 is still your winner.</h3>
                  <p className="mt-5 text-lg leading-relaxed text-white/65">The ad is strong. The product is the constraint. Keep the creative alive and move the budget instead.</p>
                </div>
                <div className="mt-10 grid gap-3 sm:grid-cols-2">
                  <CreativeSignal label="Return" value="4.8×" note="still strong" />
                  <CreativeSignal label="Decision" value="KEEP" note="do not cut the winner" />
                </div>
              </div>
            </div>
          </article>

          <div className="grid gap-5">
            <CreativeSideCard tone="orange" action="REFRESH" title="Product Demo 07" headline="The audience has seen enough." value="4.7×" note="Frequency is climbing while attention falls." visual="demo" />
            <CreativeSideCard tone="violet" action="TEST MORE" title="Founder Story 02" headline="A new idea is earning another shot." value="38%" note="Strong completion. Let it gather more proof." visual="founder" />
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-4 rounded-[28px] border border-white/10 bg-white/[0.035] p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <strong className="max-w-3xl text-2xl font-semibold tracking-tight md:text-3xl">Northstar helps you tell the difference between a bad ad and a good ad attached to the wrong business constraint.</strong>
          <Pill tone="violet">Keep · Refresh · Test</Pill>
        </div>
      </div>
    </section>
  );
}

function CreativeSignal({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="rounded-2xl border border-white/10 bg-black/15 p-4"><span className="text-xs text-white/45">{label}</span><strong className="mt-2 block text-3xl font-bold tracking-[-0.05em]">{value}</strong><span className="mt-1 block text-sm text-white/50">{note}</span></div>;
}

function CreativeSideCard({ tone, action, title, headline, value, note, visual }: { tone: "orange" | "violet"; action: string; title: string; headline: string; value: string; note: string; visual: "demo" | "founder" }) {
  return (
    <article className={`grid min-h-[270px] overflow-hidden rounded-[30px] border border-white/10 ${visual === "demo" ? "bg-gradient-to-br from-[#27203b] to-[#111019]" : "bg-gradient-to-br from-[#152b48] to-[#0c1320]"}`}>
      <div className="grid grid-cols-[0.78fr_1.22fr]">
        <div className="relative overflow-hidden border-r border-white/10 p-5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/55">{visual === "demo" ? "Product demo" : "Founder story"}</span>
          {visual === "demo" ? <ShoeVisual /> : <FounderVisual />}
        </div>
        <div className="flex flex-col justify-between p-6">
          <div><Pill tone={tone}>{action}</Pill><strong className="mt-4 block text-xl font-semibold">{title}</strong><h3 className="mt-3 text-2xl font-bold tracking-[-0.04em]">{headline}</h3></div>
          <div className="mt-6"><strong className="block text-3xl font-bold tracking-[-0.05em]">{value}</strong><span className="mt-1 block text-sm text-white/50">{note}</span></div>
        </div>
      </div>
    </article>
  );
}

function ShoeVisual() {
  return <div className="absolute left-1/2 top-1/2 h-20 w-36 -translate-x-1/2 -translate-y-1/2 -rotate-6 rounded-[60%_20%_35%_40%] bg-zinc-100 shadow-2xl"><i className="absolute bottom-[-9px] left-1 h-4 w-36 rounded-full bg-zinc-500" /><i className="absolute left-16 top-5 h-0.5 w-9 bg-zinc-400 shadow-[0_8px_0_#a1a1aa,0_16px_0_#a1a1aa]" /></div>;
}

function FounderVisual() {
  return <div className="absolute bottom-0 left-1/2 h-44 w-28 -translate-x-1/2 rounded-t-[48px] bg-white/[0.06]"><i className="absolute left-1/2 top-6 h-12 w-12 -translate-x-1/2 rounded-full bg-[#d8b49c]" /><i className="absolute bottom-[-18px] left-1/2 h-28 w-24 -translate-x-1/2 rounded-[42px_42px_12px_12px] bg-blue-800" /></div>;
}
