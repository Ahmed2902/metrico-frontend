import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { calculators } from "@/modules/marketing-site/calculators";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({ title: "Free Ecommerce Calculators", description: "Free Shopify and paid-media calculators for ROAS, MER, break-even ROAS, CPA, contribution margin, and inventory runway.", path: "/tools", keywords: ["ROAS calculator", "MER calculator", "break even ROAS calculator", "Shopify profit calculator"] });

export default function ToolsPage() {
  return <main className="min-h-screen bg-[#09090b] text-white"><LandingNav /><section className="mx-auto max-w-[1180px] px-6 py-20 md:py-28 lg:px-9"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Free tools</span><h1 className="mt-5 max-w-5xl text-5xl font-bold tracking-[-0.055em] sm:text-6xl md:text-7xl">Calculate the metric before you automate the analysis.</h1><p className="mt-6 max-w-3xl text-lg leading-8 text-zinc-400 md:text-xl">Use the formulas directly, understand their limitations, then use Stride when you want the same questions answered against synchronized Shopify and paid-media evidence.</p><div className="mt-14 grid gap-4 md:grid-cols-2">{calculators.map((calculator) => <Link key={calculator.slug} href={`/tools/${calculator.slug}`} className="group rounded-[28px] border border-white/10 bg-white/[0.025] p-7 transition hover:border-white/20 hover:bg-white/[0.045]"><span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">Calculator</span><h2 className="mt-4 text-2xl font-semibold tracking-[-0.03em]">{calculator.title}</h2><p className="mt-4 leading-7 text-zinc-400">{calculator.description}</p><code className="mt-6 block text-xs leading-6 text-zinc-600">{calculator.formula}</code></Link>)}</div></section><LandingFooter /></main>;
}
