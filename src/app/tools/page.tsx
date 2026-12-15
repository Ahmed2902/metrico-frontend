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
  return <main className="lp-dark min-h-screen"><LandingNav />
    <section className="mx-auto max-w-[1180px] px-5 py-16 sm:px-6 md:py-24 lg:px-8">
      <p className="text-sm font-semibold text-[var(--lp-accent)]">Free tools</p>
      <h1 className="mt-6 max-w-5xl text-5xl leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">Useful formulas for Shopify and paid-media decisions.</h1>
      <p className="mt-7 max-w-3xl text-lg leading-8 text-[var(--lp-text-2)] md:text-xl md:leading-9">Calculate common metrics directly, understand what each number can and cannot tell you, then use Metrico when you want the same questions answered against connected store and advertising data.</p>
      <div className="mt-14 border-t border-[var(--lp-line)]">
        {calculators.map((calculator, index) => <Link key={calculator.slug} href={`/tools/${calculator.slug}`} className="group grid gap-4 border-b border-[var(--lp-line)] py-8 md:grid-cols-[64px_1fr_1fr_auto] md:items-start md:gap-8 md:py-10">
          <span className="text-sm font-semibold text-[var(--lp-text-3)]">{String(index + 1).padStart(2, "0")}</span>
          <div><p className="text-xs font-semibold text-[var(--lp-accent)]">Calculator</p><h2 className="mt-3 text-2xl tracking-[-0.03em] group-hover:text-[var(--lp-accent)]">{calculator.title}</h2></div>
          <div><p className="leading-7 text-[var(--lp-text-2)]">{calculator.description}</p><code className="mt-4 block text-xs leading-6 text-[var(--lp-text-3)]">{calculator.formula}</code></div>
          <span className="text-sm font-semibold text-[var(--lp-text-2)] group-hover:text-[var(--lp-text)]">Open →</span>
        </Link>)}
      </div>
    </section><LandingFooter /></main>;
}
