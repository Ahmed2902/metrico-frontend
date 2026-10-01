import Link from "next/link";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
export const metadata = { title: "Install Stride on Shopify" };
function appStoreUrl() {
  try { const url = new URL(process.env.NEXT_PUBLIC_SHOPIFY_APP_STORE_URL ?? "");
    return url.protocol === "https:" && url.hostname === "apps.shopify.com" && !url.username && !url.password ? url.toString() : null;
  } catch { return null; }
}
export default function InstallPage() {
  const listing = appStoreUrl();
  return <main className="min-h-screen bg-[#09090b] text-white"><LandingNav />
    <section className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-5xl font-semibold tracking-tight">Use Stride inside Shopify.</h1>
      <p className="mt-6 text-lg text-zinc-400">Shopify handles your account, store access, and subscription. If Stride is already installed, open Shopify Admin → Apps → Stride.</p>
      <div className="mt-8 flex flex-wrap gap-4">
        {listing ? <a className="primary-button" href={listing}>Install on Shopify</a> : <p className="text-zinc-400">For development, install Stride on your development store through Shopify’s app dashboard. The public listing will be available after Shopify approval.</p>}
        <a className="secondary-button" href="https://admin.shopify.com" target="_top">Open Shopify Admin</a>
        <Link className="secondary-button" href="/pricing">View plans</Link>
      </div>
    </section><LandingFooter /></main>;
}
