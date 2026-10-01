import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import type { MarketingPage } from "./content";

type Item = MarketingPage & { href: string };
export function MarketingHub({ eyebrow, title, intro, items }: { eyebrow: string; title: string; intro: string; items: Item[] }) {
  return <main className="min-h-screen bg-[#fafaf8] text-[#202124]"><LandingNav />
    <section className="mx-auto max-w-[1240px] px-5 py-16 sm:px-6 md:py-24 lg:px-8">
      <p className="text-sm font-semibold text-[#4668d8]">{eyebrow}</p>
      <h1 className="mt-6 max-w-5xl text-5xl font-semibold leading-[0.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">{title}</h1>
      <p className="mt-7 max-w-3xl text-lg leading-8 text-[#595d64] md:text-xl md:leading-9">{intro}</p>
      <div className="mt-14 border-t border-[#d9d9d4]">
        {items.map((item, index) => <Link key={item.href} href={item.href} className="group grid gap-4 border-b border-[#d9d9d4] py-8 transition-colors hover:bg-white/60 sm:px-3 md:grid-cols-[72px_0.9fr_1.1fr_auto] md:items-start md:gap-8 md:py-10">
          <span className="text-sm font-semibold text-[#9a9ca1]">{String(index + 1).padStart(2, "0")}</span>
          <div><span className="text-xs font-semibold text-[#4668d8]">{item.eyebrow}</span><h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em]">{item.title}</h2></div>
          <p className="max-w-xl text-base leading-7 text-[#595d64]">{item.description}</p>
          <span className="text-sm font-semibold text-[#595d64] transition-colors group-hover:text-[#202124]">Read →</span>
        </Link>)}
      </div>
    </section><LandingFooter /></main>;
}
