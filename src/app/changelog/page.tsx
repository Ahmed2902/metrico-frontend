import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Metrico Changelog",
  description: "Product release notes for Metrico's Shopify commerce, paid-media, Pixel, attribution, intelligence, MCP, and conversion-delivery capabilities.",
  path: "/changelog",
  keywords: ["Metrico changelog", "Metrico release notes", "Shopify analytics updates"],
});

const releases = [
  { date: "September 2026", title: "More paid-media channels", items: ["Added the shared Metrico advertising workspace for supported providers.", "Expanded supported Meta, TikTok, and Google Ads account and performance views.", "Improved Product × Ads handling so exact, shared, and unavailable mappings stay visibly different."] },
  { date: "September 2026", title: "First-party storefront analysis", items: ["Added Metrico Pixel storefront sessions, funnels, product and collection behavior, and landing-page views.", "Added Session Explorer for individual pseudonymous sessions.", "Added Pro Visitor Journeys and advanced Attribution Paths for deeper cross-session review."] },
  { date: "September 2026", title: "Recommendations and external advisor access", items: ["Added merchant-controlled recommendations across commerce, paid media, product mapping, inventory, and storefront behavior.", "Added read-only MCP advisor access for supported external AI clients, subject to store and plan permissions.", "Simplified merchant-facing recommendations around what changed, why it matters, and what to review next."] },
  { date: "September 2026", title: "Server-side purchase conversion delivery", items: ["Added Shopify-backed purchase delivery support for configured Meta, TikTok, and Google destinations.", "Purchase values remain based on Shopify orders and supported consent-aware identifiers.", "Essentials follows its selected paid channel; Pro supports configured channels according to plan entitlements."] },
] as const;

export default function ChangelogPage() {
  return <main className="public-site min-h-screen bg-[#f7f6f2] text-[#24282d]"><LandingNav />
    <section className="mx-auto max-w-[980px] px-5 py-16 sm:px-6 md:py-24">
      <p className="text-sm font-semibold text-[#355cde]">Changelog</p>
      <h1 className="mt-6 text-5xl leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">What Metrico is shipping.</h1>
      <p className="mt-7 max-w-3xl text-lg leading-8 text-[#595d64]">Product updates for Shopify merchants. Provider availability can still depend on the integrations enabled for the deployment and the accounts you authorize.</p>
      <div className="mt-16">
        {releases.map((release) => <article key={release.title} className="grid gap-5 border-t border-[#d9d9d4] py-9 md:grid-cols-[180px_1fr] md:py-10">
          <time className="text-sm text-[#8a8d92]">{release.date}</time>
          <div><h2 className="text-2xl tracking-[-0.03em]">{release.title}</h2><ul className="mt-5 divide-y divide-[#e5e5e1] border-y border-[#e5e5e1]">{release.items.map((item) => <li key={item} className="flex gap-3 py-4 leading-7 text-[#595d64]"><span className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#355cde]" aria-hidden="true" /><span>{item}</span></li>)}</ul></div>
        </article>)}
      </div>
    </section><LandingFooter /></main>;
}
