import { TrackedLink } from "./TrackedLink";
import { Pill } from "./LandingPrimitives";

const principles = [
  ["You make the call", "Northstar stays read-only by default and does not silently change budgets."],
  ["You can see why", "Every recommendation keeps the supporting store and ad evidence one layer deeper."],
  ["You can walk away", "Disconnect provider access and keep data controls explicit."],
] as const;

export function TrustSection() {
  return (
    <section id="trust" className="bg-[#f4f4ef] py-24 text-zinc-950 md:py-32" data-track-view="trust_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="overflow-hidden rounded-[36px] bg-[#111713] text-white">
          <div className="grid gap-12 p-7 md:p-10 lg:grid-cols-[0.78fr_1.22fr] lg:gap-16 lg:p-14">
            <div>
              <Pill className="mb-6 border-white/15 bg-white/[0.05] text-white">Built for trust</Pill>
              <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:leading-[0.95]">You stay in control.</h2>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/65 md:text-xl">Northstar helps you make a better decision. It does not need to take the decision away from you.</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <TrackedLink href="/signup" className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-zinc-950 transition-all duration-200 hover:scale-[1.02] hover:bg-zinc-100" event="integration_cta_click" properties={{ origin: "trust" }}>Get started <span aria-hidden="true">↗</span></TrackedLink>
                <a href="/security" className="inline-flex items-center gap-2 rounded-full border border-white/15 px-7 py-3.5 text-sm font-semibold text-white transition-all duration-200 hover:border-white/30">Security & data <span aria-hidden="true">→</span></a>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {principles.map(([title, copy], index) => (
                <article key={title} className="rounded-[26px] border border-white/10 bg-white/[0.04] p-6">
                  <span className="text-sm font-bold text-emerald-300">0{index + 1}</span>
                  <strong className="mt-8 block text-2xl font-semibold tracking-tight">{title}</strong>
                  <p className="mt-3 text-base leading-relaxed text-white/55">{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
