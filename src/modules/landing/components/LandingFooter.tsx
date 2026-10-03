import Link from "next/link";
import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const footerGroups = [
  { label: "Product", links: [["Features", "/features"], ["Use cases", "/use-cases"], ["Integrations", "/integrations"], ["Pricing", "/pricing"], ["FAQ", "/faq"]] },
  { label: "Resources", links: [["Guides", "/guides"], ["Documentation", "/docs"], ["Glossary", "/glossary"], ["Tools", "/tools"], ["Compare", "/compare"], ["Changelog", "/changelog"]] },
  { label: "Trust", links: [["Security & data", "/security"], ["Data processing", "/data-processing"], ["Subprocessors", "/subprocessors"], ["Data deletion", "/data-deletion"], ["Responsible disclosure", "/responsible-disclosure"], ["Accessibility", "/accessibility"]] },
  { label: "Company", links: [["About", "/about"], ["Contact", "/contact"], ["Privacy", "/privacy"], ["Terms", "/terms"], ["Cookies", "/cookies"], ["Refund policy", "/refund-policy"]] },
] as const;

export function LandingFooter() {
  return (
    <footer id="cta" className="bg-[#101216] px-5 pb-8 pt-10 text-white sm:px-6">
      <div className="mx-auto max-w-[1320px]">
        <div className="relative overflow-hidden rounded-[34px] border border-white/10 bg-[#171920] px-7 py-16 shadow-[0_32px_90px_rgba(0,0,0,0.20)] sm:px-10 md:px-14 md:py-20 lg:px-16">
          <div className="pointer-events-none absolute -right-20 -top-36 h-[430px] w-[430px] rounded-full bg-[#5b70d6]/20 blur-[110px]" aria-hidden="true" />
          <div className="relative grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="max-w-4xl">
              <h2 className="text-4xl font-semibold leading-[1.01] tracking-[-0.055em] sm:text-5xl md:text-6xl lg:text-[4.5rem]">Make the next ad decision with the store in the room.</h2>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-white/58">Connect the evidence you already have. Let Stride organize it around what deserves attention next.</p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <TrackedLink className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 text-sm font-semibold !text-[#111216] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#f1f2f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91a1ec] focus-visible:ring-offset-2 focus-visible:ring-offset-[#171920]" href="/install" event="footer_install_click" properties={{ origin: "footer" }}>Install on Shopify</TrackedLink>
              <Link className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/14 bg-white/[0.04] px-6 text-sm font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/[0.08]" href="/demo">View demo</Link>
            </div>
          </div>
        </div>

        <div className="grid gap-10 px-1 py-14 sm:grid-cols-2 lg:grid-cols-[1.35fr_repeat(4,1fr)]">
          <div>
            <Brand href="/" tone="light" />
            <p className="mt-5 max-w-xs text-sm leading-6 text-white/46">Commerce and advertising intelligence for Shopify merchants and lean brand teams.</p>
            <p className="mt-3 text-xs text-white/30">Shopify · Meta Ads · TikTok Ads · Google Ads</p>
          </div>
          {footerGroups.map((group) => (
            <div key={group.label}>
              <strong className="text-sm font-semibold text-white/82">{group.label}</strong>
              <div className="mt-4 space-y-3">{group.links.map(([label, href]) => <Link className="block text-sm text-white/42 transition-colors hover:text-white/80" href={href} key={href}>{label}</Link>)}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 px-1 pt-6 text-xs text-white/28 sm:flex-row sm:items-center sm:justify-between"><span>© 2026 Stride</span><span>Merchant-controlled commerce and advertising intelligence.</span></div>
      </div>
    </footer>
  );
}
