import { Pill } from "./LandingPrimitives";

export function CampaignIntelligence() {
  return (
    <section className="bg-[#00372e] py-24 text-white md:py-32" data-track-view="campaign_intelligence_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid items-center gap-14 lg:grid-cols-[0.78fr_1.22fr] lg:gap-20">
          <div>
            <Pill className="mb-6 border-white/15 bg-white/[0.06] text-white">Smarter budget allocation</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[78px] lg:leading-[0.95]">
              Make every ad dollar work harder.
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75 md:text-xl">
              If one winner is about to run out and another can take more demand, Northstar AI shows you where to move spend instead of simply cutting growth.
            </p>
            <div className="mt-9 space-y-5 text-lg font-semibold">
              <OutcomeLine text="Scale products with room to grow." />
              <OutcomeLine text="Protect products that are getting tight." />
              <OutcomeLine text="Keep demand moving instead of stopping everything." />
            </div>
          </div>

          <div className="rounded-[34px] border border-white/10 bg-[#090d0b] p-5 shadow-[0_35px_120px_rgba(0,0,0,.36)] md:p-7">
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8fa89d]">Today&apos;s opportunity</span>
                <strong className="mt-2 block text-2xl font-semibold md:text-3xl">Move budget. Keep momentum.</strong>
              </div>
              <span className="rounded-full border border-[#567565]/30 bg-[#28493b]/35 px-3 py-1.5 text-xs font-semibold text-[#bdd0c6]">Northstar AI</span>
            </div>

            <div className="relative mt-6 grid gap-4 md:grid-cols-2">
              <BudgetCard product="Cloud Runner" status="Running tight" action="REDUCE" value="−18%" note="Strong sales · stock needs protection" tone="reduce" />
              <BudgetCard product="Trail Pro" status="Room to grow" action="SCALE" value="+14%" note="Healthy sales · plenty of stock" tone="scale" />
              <span className="absolute left-1/2 top-1/2 hidden h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-xl font-bold shadow-xl md:grid" style={{ color: "#09090b" }} aria-hidden="true">→</span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <Proof label="Campaign return" value="4.2×" />
              <Proof label="Orders" value="31" />
              <Proof label="Winning creative" value="Hook 03" />
            </div>

            <div className="mt-6 rounded-[24px] border border-[#456353]/30 bg-[#15231d] p-5 md:p-6">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8fa89d]">The result</span>
              <strong className="mt-2 block text-2xl font-semibold tracking-tight md:text-3xl">Keep the demand. Change where the next dollar goes.</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function OutcomeLine({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-4">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-sm font-bold" style={{ color: "#00372e" }}>✓</span>
      <span>{text}</span>
    </div>
  );
}

function BudgetCard({ product, status, action, value, note, tone }: { product: string; status: string; action: string; value: string; note: string; tone: "reduce" | "scale" }) {
  const accent = tone === "scale" ? "#7fa58f" : "#f1a55f";
  return (
    <article className="rounded-[26px] border border-white/10 bg-[#121713] p-5 md:p-6">
      <div className="flex items-center gap-4">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#eef0ec]" aria-hidden="true"><i className="h-5 w-9 -rotate-12 rounded-[60%_20%_35%_40%] bg-[#1d231f]" /></span>
        <div><strong className="block text-lg">{product}</strong><span className="text-sm text-white/55">{status}</span></div>
      </div>
      <div className="mt-9 flex items-end justify-between gap-4 border-t border-white/10 pt-5">
        <div>
          <span className="text-xs font-semibold" style={{ color: accent }}>{action}</span>
          <p className="mt-1 text-sm text-white/50">{note}</p>
        </div>
        <strong className="text-4xl font-bold tracking-[-0.05em]" style={{ color: accent }}>{value}</strong>
      </div>
    </article>
  );
}

function Proof({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><span className="text-xs text-white/45">{label}</span><strong className="mt-2 block text-2xl font-bold">{value}</strong></div>;
}
