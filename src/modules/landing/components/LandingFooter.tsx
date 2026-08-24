import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const footerGroups = [
  {
    label: "Product",
    links: [["What Northstar does", "#product"], ["How it works", "#how-it-works"], ["Use cases", "#use-cases"], ["Pricing", "#pricing"], ["FAQ", "#faq"]],
  },
  {
    label: "Data",
    links: [["Integrations", "#integrations"], ["Trust & control", "#trust"], ["Security & data", "/security"]],
  },
  {
    label: "Company",
    links: [["Privacy", "/privacy"], ["Terms", "/terms"], ["Contact", "/contact"], ["Merchant sign in", "/login"]],
  },
] as const;

export function LandingFooter() {
  return (
    <footer id="cta" className="bg-[#050705] text-white">
      <div className="mx-auto max-w-[1460px] px-6 py-24 lg:px-9 md:py-32">
        <div className="rounded-[38px] bg-[#004c3f] p-8 md:p-12 lg:p-16">
          <span className="text-sm font-semibold uppercase tracking-[0.14em] text-white/55">Make the next move with confidence</span>
          <h2 className="mt-6 max-w-5xl text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[86px] lg:leading-[0.94]">Know what deserves more. Then go grow it.</h2>
          <p className="mt-7 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">Bring your store and paid growth into one view, see what needs attention, and make the next budget decision with the business behind it.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <TrackedLink className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-sm font-semibold text-[#004c3f] transition-all duration-200 hover:scale-[1.03] hover:bg-zinc-100" href="/signup" event="footer_install_click" properties={{ origin: "footer" }}>Get started <span aria-hidden="true">↗</span></TrackedLink>
            <a className="inline-flex items-center gap-2 rounded-full border border-white/20 px-8 py-4 text-sm font-semibold text-white transition-colors hover:border-white/40" href="/login">Merchant sign in <span aria-hidden="true">→</span></a>
          </div>
        </div>

        <div className="grid gap-10 border-b border-white/10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div><Brand href="#top" /><p className="mt-4 max-w-xs text-sm leading-relaxed text-zinc-500">Commerce intelligence for paid growth.</p><small className="mt-3 block text-xs text-zinc-600">Shopify · Meta Ads · TikTok Ads</small></div>
          {footerGroups.map((group) => <div key={group.label}><strong className="text-sm font-semibold">{group.label}</strong><div className="mt-4 space-y-3">{group.links.map(([label, href]) => <a className="block text-sm text-zinc-500 transition-colors hover:text-white" href={href} key={href}>{label}</a>)}</div></div>)}
        </div>

        <div className="flex flex-col gap-3 py-6 text-xs text-zinc-600 md:flex-row md:items-center md:justify-between"><span>© 2026 Northstar</span><span>Read-only recommendations by default · Provider status stays explicit.</span></div>
      </div>
    </footer>
  );
}
