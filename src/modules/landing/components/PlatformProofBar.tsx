import { Pill } from "./LandingPrimitives";

const platforms = [
  { mark: "S", name: "Shopify", detail: "Your store", status: "Available", tone: "green" as const },
  { mark: "M", name: "Meta Ads", detail: "Your paid growth", status: "Beta", tone: "blue" as const },
  { mark: "T", name: "TikTok Ads", detail: "Your next growth channel", status: "Coming next", tone: "violet" as const },
] as const;

export function PlatformProofBar() {
  return (
    <section className="border-y border-white/10 bg-[#050705] text-white" aria-label="Northstar platform coverage">
      <div className="mx-auto max-w-[1460px] px-6 py-9 lg:px-9">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <p className="max-w-xl text-lg font-semibold tracking-tight text-white">Built around the systems already running your store.</p>
          <div className="grid flex-1 gap-3 sm:grid-cols-3 lg:max-w-4xl">
            {platforms.map((platform) => (
              <div key={platform.name} className="group flex items-center gap-4 rounded-full border border-white/10 bg-white/[0.035] px-4 py-3 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.06]">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-sm font-black text-zinc-950">{platform.mark}</span>
                <div className="min-w-0 flex-1"><strong className="block text-sm font-semibold text-white">{platform.name}</strong><span className="block text-xs text-zinc-500">{platform.detail}</span></div>
                <Pill tone={platform.tone} className="hidden xl:inline-flex">{platform.status}</Pill>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
