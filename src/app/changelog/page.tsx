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
  { date: "September 2026", title: "Product and advertising intelligence", items: ["Added an advertising workspace with merchant-controlled reporting views.", "Expanded TikTok account and performance views.", "Improved Product × Ads handling so exact, shared, and unavailable mappings stay visibly different."] },
  { date: "September 2026", title: "First-party storefront analysis", items: ["Added Metrico Pixel storefront sessions, funnels, product and collection behavior, and landing-page views.", "Added Session Explorer for individual pseudonymous sessions.", "Added Pro Visitor Journeys and advanced Attribution Paths for deeper cross-session review."] },
  { date: "September 2026", title: "Recommendations and external advisor access", items: ["Added merchant-controlled recommendations across commerce, paid media, product mapping, inventory, and storefront behavior.", "Added read-only MCP advisor access for supported external AI clients, subject to store and plan permissions.", "Simplified merchant-facing recommendations around what changed, why it matters, and what to review next."] },
  { date: "October 2026", title: "Purchase event delivery and commerce intelligence", items: ["Added supported TikTok event delivery configuration and commerce intelligence.", "Added a dedicated connection testing workspace.", "Eligible server-side Purchase events, first-party storefront analysis and Shopify commerce reporting work together when configured."] },
] as const;

export default function ChangelogPage() {
  return <main className="lp-dark min-h-screen"><LandingNav />
    <section className="mx-auto max-w-[980px] px-5 py-16 sm:px-6 md:py-24">
      <p className="text-sm font-semibold text-[var(--lp-accent)]">Changelog</p>
      <h1 className="mt-6 text-5xl leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">What Metrico is shipping.</h1>
      <p className="mt-7 max-w-3xl text-lg leading-8 text-[var(--lp-text-2)]">Product updates for Shopify merchants. Provider availability can still depend on the integrations enabled for the deployment and the accounts you authorize.</p>
      <div className="mt-16">
        {releases.map((release) => <article key={release.title} className="grid gap-5 border-t border-[var(--lp-line)] py-9 md:grid-cols-[180px_1fr] md:py-10">
          <time className="text-sm text-[var(--lp-text-3)]">{release.date}</time>
          <div><h2 className="text-2xl tracking-[-0.03em]">{release.title}</h2><ul className="mt-5 divide-y divide-[var(--lp-line)] border-y border-[var(--lp-line)]">{release.items.map((item) => <li key={item} className="flex gap-3 py-4 leading-7 text-[var(--lp-text-2)]"><span className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#355cde]" aria-hidden="true" /><span>{item}</span></li>)}</ul></div>
        </article>)}
      </div>
    </section><LandingFooter /></main>;
}
