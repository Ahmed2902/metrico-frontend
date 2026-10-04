import { buildPublicMetadata } from "@/modules/marketing-site/seo";
import Link from "next/link";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";

export const metadata = buildPublicMetadata({ title: "Install Metrico on Shopify", description: "Install Metrico, connect advertising accounts and review Shopify commerce and purchase signals in one workspace.", path: "/install" });

function appStoreUrl() {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SHOPIFY_APP_STORE_URL ?? "");
    return url.protocol === "https:" && url.hostname === "apps.shopify.com" && !url.username && !url.password ? url.toString() : null;
  } catch {
    return null;
  }
}

export default function InstallPage() {
  const listing = appStoreUrl();
  return <main className="min-h-screen bg-[#f7f6f2] text-[#24282d]"><LandingNav />
    <section className="mx-auto grid max-w-[1100px] gap-12 px-5 py-16 sm:px-6 md:py-24 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20 lg:px-8">
      <div>
        <p className="text-sm font-semibold text-[#355cde]">Install Metrico</p>
        <h1 className="mt-6 text-5xl font-semibold leading-[0.98] tracking-[-0.055em] sm:text-6xl">Use Metrico inside Shopify.</h1>
        <p className="mt-7 text-lg leading-8 text-[#595d64]">Shopify handles your store access and app subscription flow. If Metrico is already installed, open Shopify Admin → Apps → Metrico.</p>
        <div className="mt-9 flex flex-wrap gap-3">
          {listing ? <a className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#24282d] px-6 text-sm font-semibold !text-white transition-colors hover:bg-[#34363a]" href={listing}>Install on Shopify</a> : null}
          <a className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#d7d7d2] bg-white px-6 text-sm font-semibold !text-[#24282d] transition-colors hover:bg-[#f4f4f0]" href="https://admin.shopify.com" target="_top">Open Shopify Admin</a>
          <Link className="inline-flex min-h-12 items-center justify-center px-2 text-sm font-semibold !text-[#355cde]" href="/pricing">View plans</Link>
        </div>
        {!listing ? <p className="mt-7 rounded-xl border border-[#d9d9d4] bg-white p-5 text-sm leading-6 text-[#595d64]">For development, install Metrico on your development store through Shopify’s app dashboard. The public App Store listing will be linked here only after Shopify approval.</p> : null}
      </div>

      <div className="rounded-[20px] border border-[#d9d9d4] bg-white p-7 md:p-9">
        <p className="text-sm font-semibold text-[#355cde]">What happens next</p>
        <ol className="mt-6 space-y-0">
          {[["1", "Install in Shopify", "Approve Metrico for the store you want to use."], ["2", "Connect advertising accounts", "Authorize the supported Meta, TikTok, or Google Ads accounts you want Metrico to review."], ["3", "Open the workspace", "Review commerce, paid-media, and recommendation views inside the Shopify app flow."]].map(([number, title, copy]) => <li className="grid grid-cols-[40px_1fr] gap-4 border-t border-[#e5e5e1] py-6 first:border-t-0 first:pt-0 last:pb-0" key={number}><span className="text-sm font-semibold text-[#9a9ca1]">0{number}</span><div><strong className="text-base font-semibold">{title}</strong><p className="mt-2 text-sm leading-6 text-[#595d64]">{copy}</p></div></li>)}
        </ol>
      </div>
    </section><LandingFooter /></main>;
}
