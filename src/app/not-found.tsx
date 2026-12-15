import Link from "next/link";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";

export default function NotFound() {
  return (
    <main className="lp-dark min-h-screen">
      <LandingNav />
      <section aria-label="Page recovery" className="mx-auto max-w-7xl px-6 py-12 sm:py-24">
        <p className="text-sm font-semibold text-[var(--lp-accent)]">404 · Page not found</p>
        <h1 className="mt-6 max-w-3xl text-5xl font-medium leading-[1.2] tracking-[-0.05em] md:text-[3.5rem]">Let’s get you back on track.</h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-[var(--lp-text-2)]">This link may have changed, or the page may no longer exist. You can return to Metrico or look at the product.</p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/" className="lp-btn lp-btn-primary">Return home</Link>
          <Link href="/#product" className="lp-btn lp-btn-secondary">See the product</Link>
        </div>
        <p className="mt-8 text-sm text-[var(--lp-text-2)]">Need help finding something? <Link href="/contact" className="font-semibold text-[var(--lp-accent)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lp-accent)]">Contact Metrico</Link></p>
      </section>
      <LandingFooter />
    </main>
  );
}
