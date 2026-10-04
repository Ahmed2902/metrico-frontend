import Link from "next/link";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#f7f6f2] text-[#24282d]">
      <LandingNav />
      <section aria-label="Page recovery" className="mx-auto max-w-[1180px] px-5 py-20 sm:px-6 md:py-28">
        <p className="text-sm font-semibold text-[#355cde]">404 · Page not found</p>
        <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-[1.1] tracking-[-0.04em] sm:text-5xl">Let’s get you back on track.</h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-[#59616b]">This link may have changed, or the page may no longer exist. You can return to Metrico or explore the guides.</p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#24282d] px-6 text-sm font-semibold !text-white hover:bg-[#30363d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#355cde]">Return home</Link>
          <Link href="/guides" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#c3c6c0] px-6 text-sm font-semibold text-[#24282d] hover:bg-[#eeede7] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#355cde]">Explore guides</Link>
        </div>
        <p className="mt-8 text-sm text-[#59616b]">Need help finding something? <Link href="/contact" className="font-semibold text-[#355cde] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#355cde]">Contact Metrico</Link></p>
      </section>
      <LandingFooter />
    </main>
  );
}
