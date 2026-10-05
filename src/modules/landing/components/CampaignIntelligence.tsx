import { Pill } from "./LandingPrimitives";

export function CampaignIntelligence() {
  return (
    <section className="bg-[#00372e] py-24 text-white md:py-32" data-track-view="campaign_intelligence_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid items-center gap-14 lg:grid-cols-[0.78fr_1.22fr] lg:gap-20">
          <div>
            <Pill className="mb-6 border-white/15 bg-white/[0.06] text-white">Campaign intelligence</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[78px] lg:leading-[0.95]">
              Understand why performance changed.
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75 md:text-xl">
              Metrico compares observed Meta delivery across periods and makes the drivers visible: spend, ROAS, CPA, CTR, CPC, CPM, frequency, and the quality of the evidence behind the conclusion.
            </p>
            <div className="mt-9 space-y-5 text-lg font-semibold">
              <OutcomeLine text="Separate Meta attribution from Shopify business truth." />
              <OutcomeLine text="See the historical drivers behind an efficiency change." />
              <OutcomeLine text="Investigate before increasing or cutting spend." />
            </div>
          </div>

          <div className="rounded-[34px] border border-white/10 bg-[#090d0b] p-5 shadow-[0_35px_120px_rgba(0,0,0,.36)] md:p-7">
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8fa89d]">Illustrative historical finding</span>
                <strong className="mt-2 block text-2xl font-semibold md:text-3xl">Efficiency weakened while spend increased.</strong>
              </div>
              <span className="rounded-full border border-[#567565]/30 bg-[#28493b]/35 px-3 py-1.5 text-xs font-semibold text-[#bdd0c6]">Meta evidence</span>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <PeriodCard label="Current period" spend="+29% spend" roas="3.1× ROAS" note="CTR 1.6% · CPM EGP 142" tone="current" />
              <PeriodCard label="Comparison period" spend="Baseline" roas="3.9× ROAS" note="CTR 1.9% · CPM EGP 127" tone="baseline" />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <Proof label="ROAS change" value="−21%" />
              <Proof label="CTR change" value="−17%" />
              <Proof label="CPM change" value="+12%" />
            </div>

            <div className="mt-6 rounded-[24px] border border-[#456353]/30 bg-[#15231d] p-5 md:p-6">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8fa89d]">Suggested investigation</span>
              <strong className="mt-2 block text-2xl font-semibold tracking-tight md:text-3xl">Inspect audience and creative delivery before increasing spend.</strong>
              <p className="mt-3 text-sm leading-relaxed text-white/55">Historical diagnosis, not a predicted outcome or an exact budget instruction.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function OutcomeLine({ text }: { text: string }) {
  return <div className="flex items-center gap-4"><span className="grid h-8 w-8 place-items-center rounded-full bg-white text-sm font-bold" style={{ color: "#00372e" }}>✓</span><span>{text}</span></div>;
}

function PeriodCard({ label, spend, roas, note, tone }: { label: string; spend: string; roas: string; note: string; tone: "current" | "baseline" }) {
  const accent = tone === "current" ? "#f2c36d" : "#83bea0";
  return <article className="rounded-[26px] border border-white/10 bg-[#121713] p-5 md:p-6"><span className="text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: accent }}>{label}</span><strong className="mt-6 block text-3xl font-bold tracking-[-0.05em]">{roas}</strong><span className="mt-2 block text-sm text-white/60">{spend}</span><p className="mt-5 border-t border-white/10 pt-4 text-sm text-white/45">{note}</p></article>;
}

function Proof({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><span className="text-xs text-white/45">{label}</span><strong className="mt-2 block text-2xl font-bold">{value}</strong></div>;
}
