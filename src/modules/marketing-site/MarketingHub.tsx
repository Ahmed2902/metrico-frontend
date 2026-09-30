import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import type { MarketingPage } from "./content";

type Item = MarketingPage & { href: string };
export function MarketingHub({ eyebrow, title, intro, items }: { eyebrow: string; title: string; intro: string; items: Item[] }) {
  return <main className="min-h-screen bg-[#09090b] text-white"><LandingNav />
    <section className="mx-auto max-w-[1180px] px-6 py-20 md:py-28 lg:px-9">
      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">{eyebrow}</span>
      <h1 className="mt-5 max-w-5xl text-5xl font-bold tracking-[-0.055em] sm:text-6xl md:text-7xl">{title}</h1>
      <p className="mt-6 max-w-3xl text-lg leading-8 text-zinc-400 md:text-xl">{intro}</p>
      <div className="mt-14 grid gap-4 md:grid-cols-2">
        {items.map((item) => <Link key={item.href} href={item.href} className="group rounded-[28px] border border-white/10 bg-white/[0.025] p-7 transition hover:border-white/20 hover:bg-white/[0.045]">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">{item.eyebrow}</span>
          <h2 className="mt-4 text-2xl font-semibold tracking-[-0.03em] group-hover:text-white">{item.title}</h2>
          <p className="mt-4 leading-7 text-zinc-400">{item.description}</p>
          <span className="mt-6 inline-flex text-sm font-semibold text-zinc-300">Explore <span className="ml-2" aria-hidden="true">→</span></span>
        </Link>)}
      </div>
    </section><LandingFooter /></main>;
}
