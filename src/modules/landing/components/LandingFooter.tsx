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
    <footer id="cta" className="border-t border-[#e5e5e1] bg-[#fafaf8] text-[#202124]">
      <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-6 md:py-24 lg:px-8">
        <div className="grid gap-10 border-b border-[#d9d9d4] pb-16 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-[#4668d8]">Ready to review your store differently?</p>
            <h2 className="mt-5 text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-5xl md:text-6xl">See what deserves attention before your next ad decision.</h2>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <TrackedLink className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#202124] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#34363a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-2" href="/install" event="footer_install_click" properties={{ origin: "footer" }}>Install on Shopify</TrackedLink>
            <Link className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#d7d7d2] bg-white px-6 text-sm font-semibold text-[#202124] transition-colors hover:bg-[#f4f4f0]" href="/pricing">See pricing</Link>
          </div>
        </div>

        <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.35fr_repeat(4,1fr)]">
          <div><Brand href="/" /><p className="mt-5 max-w-xs text-sm leading-6 text-[#767a81]">Commerce and advertising intelligence for Shopify merchants and small brand teams.</p><p className="mt-3 text-xs text-[#9a9ca1]">Shopify · Meta Ads · TikTok Ads · Google Ads</p></div>
          {footerGroups.map((group) => <div key={group.label}><strong className="text-sm font-semibold">{group.label}</strong><div className="mt-4 space-y-3">{group.links.map(([label, href]) => <Link className="block text-sm text-[#767a81] transition-colors hover:text-[#202124]" href={href} key={href}>{label}</Link>)}</div></div>)}
        </div>

        <div className="flex flex-col gap-3 border-t border-[#e5e5e1] pt-6 text-xs text-[#9a9ca1] sm:flex-row sm:items-center sm:justify-between"><span>© 2026 Stride</span><span>Shopify app for merchant-controlled commerce and advertising review.</span></div>
      </div>
    </footer>
  );
}
