import { redirect } from "next/navigation";
import { SHOPIFY_LISTING_URL } from "@/shared/config/shopify";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";
import Link from "next/link";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";

export const metadata = buildPublicMetadata({ title: "Install Metrico on Shopify", description: "Install Metrico, connect advertising accounts and review Shopify commerce and purchase signals in one workspace.", path: "/install" });

export default function InstallPage() {
  const listing = SHOPIFY_LISTING_URL;
  if (listing) redirect(listing);
  return <main className="lp-dark min-h-screen"><LandingNav />
    <section className="mx-auto grid max-w-[1100px] gap-12 px-5 py-16 sm:px-6 md:py-24 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20 lg:px-8">
      <div>
        <p className="text-sm font-semibold text-[var(--lp-accent)]">Install Metrico</p>
        <h1 className="mt-6 text-5xl font-semibold leading-[0.98] tracking-[-0.055em] sm:text-6xl">Use Metrico inside Shopify.</h1>
        <p className="mt-7 text-lg leading-8 text-[var(--lp-text-2)]">Shopify handles your store access and app subscription flow. If Metrico is already installed, open Shopify Admin → Apps → Metrico.</p>
        <div className="mt-9 flex flex-wrap gap-3">
          {listing ? <a className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--lp-btn)] px-6 text-sm font-semibold !text-[#08090a] transition-colors hover:bg-white" href={listing}>Install on Shopify</a> : null}
          <a className="inline-flex min-h-12 items-center justify-center rounded-full border border-[var(--lp-line)] bg-[var(--lp-surface)] px-6 text-sm font-semibold !text-[var(--lp-text)] transition-colors hover:bg-[var(--lp-raised)]" href="https://admin.shopify.com" target="_top">Open Shopify Admin</a>
          <Link className="inline-flex min-h-12 items-center justify-center px-2 text-sm font-semibold !text-[var(--lp-accent)]" href="/pricing">View plans</Link>
        </div>
        {!listing ? <p className="mt-7 rounded-xl border border-[var(--lp-line)] bg-[var(--lp-surface)] p-5 text-sm leading-6 text-[var(--lp-text-2)]">Metrico’s Shopify App Store listing is coming soon. Once it is available, you can install Metrico here. Already installed? Open Metrico from Shopify Admin.</p> : null}
      </div>

      <div className="rounded-[20px] border border-[var(--lp-line)] bg-[var(--lp-surface)] p-7 md:p-9">
        <p className="text-sm font-semibold text-[var(--lp-accent)]">What happens next</p>
        <ol className="mt-6 space-y-0">
          {[["1", "Install in Shopify", "Approve Metrico for the store you want to use."], ["2", "Connect advertising accounts", "Connect TikTok to set up Purchase tracking. Pro also includes campaign and ad analytics."], ["3", "Open the workspace", "Review commerce, paid-media, and recommendation views inside the Shopify app flow."]].map(([number, title, copy]) => <li className="grid grid-cols-[40px_1fr] gap-4 border-t border-[var(--lp-line)] py-6 first:border-t-0 first:pt-0 last:pb-0" key={number}><span className="text-sm font-semibold text-[var(--lp-text-3)]">0{number}</span><div><strong className="text-base font-semibold">{title}</strong><p className="mt-2 text-sm leading-6 text-[var(--lp-text-2)]">{copy}</p></div></li>)}
        </ol>
      </div>
    </section><LandingFooter /></main>;
}
