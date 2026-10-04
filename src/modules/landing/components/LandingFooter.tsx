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
    <footer id="cta" className="relative overflow-hidden bg-[#101216] px-5 pb-8 pt-24 text-white sm:px-6 md:pt-32">
      <div className="pointer-events-none absolute right-[8%] top-8 h-[420px] w-[420px] rounded-full bg-[#355cde]/12 blur-[120px]" aria-hidden="true" />
      <div className="relative mx-auto max-w-[1320px]">
        <div className="grid gap-10 border-b border-white/10 pb-20 lg:grid-cols-[1fr_auto] lg:items-end lg:gap-20 md:pb-24">
          <div className="max-w-4xl">
            <h2 className="text-4xl font-semibold leading-[1.01] tracking-[-0.055em] sm:text-5xl md:text-6xl lg:text-[4.5rem]">Make the next ad decision with the store in the room.</h2>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-white/56">Connect the evidence you already have. Metrico organizes it around what deserves attention next.</p>
          </div>

          <div className="flex flex-wrap gap-3 lg:justify-end">
            <TrackedLink className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 text-sm font-semibold !text-[#24282d] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#f1f2f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91a1ec] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101216]" href="/install" event="footer_install_click" properties={{ origin: "footer" }}>Install on Shopify</TrackedLink>
            <Link className="inline-flex min-h-12 items-center justify-center px-3 text-sm font-semibold text-white/64 transition-colors hover:text-white" href="/#product">Explore the demo</Link>
          </div>
        </div>

        <div className="grid gap-12 py-14 sm:grid-cols-2 lg:grid-cols-[1.35fr_repeat(4,1fr)]">
          <div>
            <Brand href="/" tone="light" />
            <p className="mt-5 max-w-xs text-sm leading-6 text-white/46">Commerce and advertising intelligence for Shopify merchants and lean brand teams.</p>
            <p className="mt-3 text-xs text-white/75">Shopify · Meta Ads · TikTok Ads · Google Ads</p>
          </div>
          {footerGroups.map((group) => (
            <div key={group.label}>
              <strong className="text-sm font-semibold text-white/82">{group.label}</strong>
              <div className="mt-4 space-y-3">{group.links.map(([label, href]) => <Link className="block text-sm text-white/75 transition-colors hover:text-white/80" href={href} key={href}>{label}</Link>)}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/75 sm:flex-row sm:items-center sm:justify-between"><span>© 2026 Metrico</span><span>Merchant-controlled commerce and advertising intelligence.</span></div>
      </div>
    </footer>
  );
}
