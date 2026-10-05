import { Pill } from "./LandingPrimitives";

export function CreativeIntelligence() {
  return (
    <section className="bg-[#0b0b0b] py-24 text-white md:py-32" data-track-view="creative_intelligence_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid items-end gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <Pill className="mb-6 border-white/15 bg-white/[0.04] text-zinc-200">Creative intelligence</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[78px] lg:leading-[0.95]">See the symptoms before you call it fatigue.</h2>
          </div>
          <p className="max-w-2xl text-lg leading-relaxed text-zinc-400 md:text-xl lg:justify-self-end">
            Metrico V1 looks at historical exposure, engagement, efficiency, and creative context. It surfaces evidence to review—not a made-up probability that a creative will fail next week.
          </p>
        </div>

        <div className="mt-16 grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
          <article className="overflow-hidden rounded-[34px] border border-white/10 bg-[#111713] shadow-[0_35px_100px_rgba(0,0,0,.32)]">
            <div className="grid min-h-[560px] md:grid-cols-[0.92fr_1.08fr]">
              <WinningCreativeVisual />
              <div className="flex flex-col justify-between p-7 md:p-10 lg:p-12">
                <div>
                  <Pill tone="green">STABLE EVIDENCE</Pill>
                  <h3 className="mt-6 text-4xl font-bold tracking-[-0.05em] md:text-5xl">UGC · Hook 03 is still holding.</h3>
                  <p className="mt-5 text-lg leading-relaxed text-white/65">In this illustrative period, repeat exposure rose only modestly while CTR and provider efficiency stayed stable. There is no historical reason to call the creative tired yet.</p>
                </div>
                <div className="mt-10 grid gap-3 sm:grid-cols-2">
                  <CreativeSignal label="Frequency change" value="+4%" note="vs comparison" />
                  <CreativeSignal label="CTR change" value="+1%" note="historically stable" />
                </div>
              </div>
            </div>
          </article>

          <div className="grid gap-5">
            <CreativeSideCard action="REVIEW" title="Product Demo 07" headline="Repeat exposure rose while attention weakened." value="+26% freq." note="CTR −19% · CPA +17% versus comparison." visual="demo" />
            <CreativeSideCard action="MORE DATA" title="Founder Story 02" headline="A new idea needs more evidence." value="3 days" note="Too little history for a strong conclusion." visual="founder" />
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-4 rounded-[28px] border border-white/10 bg-[#131313] p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <strong className="max-w-3xl text-2xl font-semibold tracking-tight md:text-3xl">Metrico helps separate observed creative weakness from campaign, audience, product, and data-quality context.</strong>
          <span className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-zinc-300">Stable · Review · More data</span>
        </div>
      </div>
    </section>
  );
}

function WinningCreativeVisual() {
  return (
    <div className="relative min-h-[430px] overflow-hidden border-b border-white/10 bg-[#dfe8dc] p-7 text-[#111713] md:min-h-0 md:border-b-0 md:border-r">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(149,191,71,.32),transparent_36%)]" aria-hidden="true" />
      <div className="relative z-10 flex h-full min-h-[430px] flex-col">
        <div className="flex items-center justify-between gap-3"><span className="text-xs font-bold uppercase tracking-[0.14em] text-[#425243]">Paid social · UGC</span><span className="rounded-full border border-[#111713]/10 bg-white/70 px-3 py-1.5 text-xs font-semibold">00:12</span></div>
        <div className="mt-10 max-w-[280px]"><span className="text-sm font-semibold text-[#476048]">Cloud Runner</span><strong className="mt-3 block text-4xl font-bold leading-[0.95] tracking-[-0.055em] sm:text-5xl">The shoe everyone keeps asking about.</strong></div>
        <div className="relative mt-auto h-[190px]"><div className="absolute bottom-5 left-1/2 h-20 w-[250px] -translate-x-1/2 -rotate-6 rounded-[62%_20%_32%_38%] bg-[#151a16] shadow-[0_30px_50px_rgba(17,23,19,.22)]"><span className="absolute bottom-[-10px] left-3 right-[-8px] h-4 rounded-full bg-[#829180]" /><span className="absolute left-[118px] top-5 h-0.5 w-12 bg-[#d8ddd5] shadow-[0_9px_0_#d8ddd5,0_18px_0_#d8ddd5]" /></div><span className="absolute bottom-0 left-0 grid h-14 w-14 place-items-center rounded-full bg-white text-sm font-bold text-[#111713] shadow-xl">▶</span><span className="absolute bottom-1 right-0 rounded-full bg-[#004c3f] px-4 py-2 text-xs font-semibold text-white">Shop now</span></div>
      </div>
    </div>
  );
}

function CreativeSignal({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="rounded-2xl border border-white/10 bg-black/15 p-4"><span className="text-xs text-white/45">{label}</span><strong className="mt-2 block text-3xl font-bold tracking-[-0.05em]">{value}</strong><span className="mt-1 block text-sm text-white/50">{note}</span></div>;
}

function CreativeSideCard({ action, title, headline, value, note, visual }: { action: string; title: string; headline: string; value: string; note: string; visual: "demo" | "founder" }) {
  const accentClass = visual === "demo" ? "border-orange-300/20 bg-[#171411]" : "border-[#95bf47]/20 bg-[#111713]";
  const badgeClass = visual === "demo" ? "border-orange-300/25 bg-orange-300/10 text-orange-200" : "border-[#95bf47]/25 bg-[#95bf47]/10 text-[#cde5a1]";
  return <article className={`min-h-[270px] overflow-hidden rounded-[30px] border ${accentClass}`}><div className="grid h-full grid-cols-[0.76fr_1.24fr]"><div className="relative overflow-hidden border-r border-white/10 p-5"><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">{visual === "demo" ? "Product demo" : "Founder story"}</span><div className="absolute inset-x-5 bottom-7 top-14 rounded-[22px] border border-white/10 bg-white/[0.05] p-4"><span className="absolute bottom-4 left-4 text-[10px] text-white/40">Historical creative preview</span></div></div><div className="flex flex-col justify-between p-6"><div><span className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold ${badgeClass}`}>{action}</span><strong className="mt-4 block text-xl font-semibold">{title}</strong><h3 className="mt-3 text-2xl font-bold tracking-[-0.04em]">{headline}</h3></div><div className="mt-6"><strong className="block text-3xl font-bold tracking-[-0.05em]">{value}</strong><span className="mt-1 block text-sm text-white/50">{note}</span></div></div></div></article>;
}
