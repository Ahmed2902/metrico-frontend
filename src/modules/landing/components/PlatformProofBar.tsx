import { Pill } from "./LandingPrimitives";

const platforms = [
  { mark: "S", name: "Shopify", detail: "Store, inventory & orders", status: "Available", tone: "green" as const },
  { mark: "M", name: "Meta Ads", detail: "Campaigns, ads & creatives", status: "Beta", tone: "blue" as const },
  { mark: "T", name: "TikTok Ads", detail: "Paid-demand intelligence", status: "Coming next", tone: "violet" as const },
] as const;

export function PlatformProofBar() {
  return (
    <section className="border-y border-white/10 bg-zinc-950 text-white" aria-label="Northstar platform coverage">
      <div className="mx-auto max-w-[1460px] px-6 py-8 lg:px-9">
        <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <p className="text-sm font-semibold text-zinc-200">Built around the systems already running your store.</p>
          <p className="text-sm text-zinc-500">Provider status reflects what merchants can actually use today.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {platforms.map((platform) => (
            <div key={platform.name} className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4 transition-all duration-200 hover:border-zinc-700 hover:bg-white/[0.055]">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-black/30 text-sm font-bold text-white">{platform.mark}</span>
              <div className="min-w-0 flex-1">
                <strong className="block text-base font-semibold text-white">{platform.name}</strong>
                <span className="mt-0.5 block text-sm text-zinc-500">{platform.detail}</span>
              </div>
              <Pill tone={platform.tone}>{platform.status}</Pill>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
