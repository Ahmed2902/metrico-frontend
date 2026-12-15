import Link from "next/link";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import type { MarketingPage } from "./content";

type Item = MarketingPage & { href: string };

export function MarketingHub({ eyebrow, title, intro, items }: { eyebrow: string; title: string; intro: string; items: Item[] }) {
  return (
    <main className="lp-dark min-h-screen">
      <LandingNav />
      <section className="mx-auto max-w-[1240px] px-5 py-16 sm:px-6 md:py-20 lg:px-8">
        <p className="text-sm font-semibold text-[var(--lp-accent)]">{eyebrow}</p>
        <h1 className="mt-5 max-w-4xl text-4xl font-bold leading-[1.02] tracking-[-0.045em] sm:text-5xl md:text-6xl">{title}</h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-[var(--lp-text-2)] md:text-xl md:leading-9">{intro}</p>

        <div className="mt-12 overflow-hidden rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-surface)]">
          {items.map((item, index) => (
            <Link
              key={item.href}
              href={item.href}
              className="group grid gap-4 border-b border-[var(--lp-line)] px-5 py-7 transition-colors last:border-b-0 hover:bg-[var(--lp-raised)] sm:px-6 md:grid-cols-[56px_0.9fr_1.1fr_auto] md:items-start md:gap-8 md:px-7 md:py-8"
            >
              <span className="text-sm font-semibold text-[var(--lp-text-3)]">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <span className="text-xs font-semibold text-[var(--lp-accent)]">{item.eyebrow}</span>
                <h2 className="mt-2.5 text-xl font-semibold tracking-[-0.025em] md:text-2xl">{item.title}</h2>
              </div>
              <p className="max-w-xl text-base leading-7 text-[var(--lp-text-2)]">{item.description}</p>
              <span className="text-sm font-semibold text-[var(--lp-text-2)] transition-colors group-hover:text-[var(--lp-text)]">Read →</span>
            </Link>
          ))}
        </div>
      </section>
      <LandingFooter />
    </main>
  );
}
