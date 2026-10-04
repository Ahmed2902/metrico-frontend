import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { calculators } from "@/modules/marketing-site/calculators";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Free Ecommerce Calculators",
  description: "Free Shopify and paid-media calculators for ROAS, MER, break-even ROAS, CPA, contribution margin, and inventory runway.",
  path: "/tools",
  keywords: ["ROAS calculator", "MER calculator", "break even ROAS calculator", "Shopify profit calculator"],
});

export default function ToolsPage() {
  return <main className="public-site min-h-screen bg-[#f7f6f2] text-[#24282d]"><LandingNav />
    <section className="mx-auto max-w-[1180px] px-5 py-16 sm:px-6 md:py-24 lg:px-8">
      <p className="text-sm font-semibold text-[#355cde]">Free tools</p>
      <h1 className="mt-6 max-w-5xl text-5xl leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">Useful formulas for Shopify and paid-media decisions.</h1>
      <p className="mt-7 max-w-3xl text-lg leading-8 text-[#595d64] md:text-xl md:leading-9">Calculate common metrics directly, understand what each number can and cannot tell you, then use Metrico when you want the same questions answered against connected store and advertising data.</p>
      <div className="mt-14 border-t border-[#d9d9d4]">
        {calculators.map((calculator, index) => <Link key={calculator.slug} href={`/tools/${calculator.slug}`} className="group grid gap-4 border-b border-[#d9d9d4] py-8 md:grid-cols-[64px_1fr_1fr_auto] md:items-start md:gap-8 md:py-10">
          <span className="text-sm font-semibold text-[#9a9ca1]">{String(index + 1).padStart(2, "0")}</span>
          <div><p className="text-xs font-semibold text-[#355cde]">Calculator</p><h2 className="mt-3 text-2xl tracking-[-0.03em] group-hover:text-[#355cde]">{calculator.title}</h2></div>
          <div><p className="leading-7 text-[#595d64]">{calculator.description}</p><code className="mt-4 block text-xs leading-6 text-[#8a8d92]">{calculator.formula}</code></div>
          <span className="text-sm font-semibold text-[#595d64] group-hover:text-[#24282d]">Open →</span>
        </Link>)}
      </div>
    </section><LandingFooter /></main>;
}
