import Link from "next/link";
import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const footerGroups = [
  {
    label: "Product",
    links: [["Features", "/features"], ["Use cases", "/use-cases"], ["Integrations", "/integrations"], ["Pricing", "/pricing"], ["FAQ", "/faq"], ["Who Stride is for", "/for"]],
  },
  {
    label: "Resources",
    links: [["Free tools", "/tools"], ["Templates", "/templates"], ["Checklists", "/checklists"], ["Documentation", "/docs"], ["Guides", "/guides"], ["Glossary", "/glossary"], ["Compare", "/compare"], ["Changelog", "/changelog"]],
  },
  {
    label: "Data & trust",
    links: [["Security & data", "/security"], ["Data processing", "/data-processing"], ["Subprocessors", "/subprocessors"], ["Responsible disclosure", "/responsible-disclosure"], ["Accessibility", "/accessibility"]],
  },
  {
    label: "Company & legal",
    links: [["About", "/about"], ["Privacy", "/privacy"], ["Terms", "/terms"], ["Cookies", "/cookies"], ["Refund policy", "/refund-policy"], ["Data deletion", "/data-deletion"], ["Contact", "/contact"], ["Merchant sign in", "/install"]],
  },
] as const;

const darkText = { color: "#09090b" } as const;

export function LandingFooter() {
  return (
    <footer id="cta" className="overflow-hidden bg-[#050705] text-white">
      <div className="mx-auto max-w-[1460px] px-6 pt-24 md:pt-32 lg:px-9">
        <div className="rounded-[38px] bg-[#00372e] p-8 md:p-12 lg:p-16">
          <span className="text-sm font-semibold uppercase tracking-[0.14em] text-white/55">Historical decision intelligence, without another wall of charts</span>
          <h2 className="mt-6 max-w-5xl text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[86px] lg:leading-[0.94]">Know what deserves investigation next.</h2>
          <p className="mt-7 max-w-2xl text-lg leading-relaxed text-white/70 md:text-xl">Connect the store and paid-media evidence. Stride keeps each source explicit, surfaces the historical finding, and keeps the supporting evidence ready when you want to inspect it.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <TrackedLink className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-100" style={darkText} href="/install" event="footer_install_click" properties={{ origin: "footer" }}><span style={darkText}>Install on Shopify</span><span style={darkText} aria-hidden="true">↗</span></TrackedLink>
            <Link className="inline-flex items-center gap-2 rounded-full border border-white/20 px-8 py-4 text-sm font-semibold text-white transition-colors hover:border-white/40" href="/pricing">See pricing <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <div className="grid gap-10 border-b border-white/10 py-14 md:grid-cols-2 lg:grid-cols-[1.3fr_repeat(4,1fr)]">
          <div><Brand href="/" /><p className="mt-4 max-w-xs text-sm leading-relaxed text-zinc-500">Commerce and advertising intelligence for Shopify brands.</p><small className="mt-3 block text-xs text-zinc-600">Shopify · Meta Ads · TikTok Ads · Google Ads</small></div>
          {footerGroups.map((group) => <div key={group.label}><strong className="text-sm font-semibold">{group.label}</strong><div className="mt-4 space-y-3">{group.links.map(([label, href]) => <Link className="block text-sm text-zinc-500 transition-colors hover:text-white" href={href} key={href}>{label}</Link>)}</div></div>)}
        </div>
        <div className="flex flex-col gap-3 py-6 text-xs text-zinc-600 md:flex-row md:items-center md:justify-between"><span>© 2026 Stride</span><span>Stride surfaces evidence · You stay in control.</span></div>
      </div>
      <div className="relative mt-10 overflow-hidden border-t border-white/10 px-3 pt-14 md:pt-20" aria-label="Stride brand wordmark"><div className="mx-auto max-w-[1460px] px-3 md:px-6"><span className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-700">Commerce intelligence for paid growth</span></div><div className="ns-brand-word -mb-[0.13em] mt-8 select-none whitespace-nowrap text-center text-[clamp(7rem,18vw,19rem)] font-black leading-[0.72] tracking-[-0.07em]">STRIDE</div></div>
    </footer>
  );
}
