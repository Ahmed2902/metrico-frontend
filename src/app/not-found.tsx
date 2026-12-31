import Link from "next/link";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";

export default function NotFound() {
  return (
    <main className="lp-site">
      <LandingNav />
      <section aria-label="Page recovery" className="lp-doc">
        <p className="lp-doc-kicker">404 · Page not found</p>
        <h1>Let’s get you back on track.</h1>
        <p className="lp-doc-intro">This link may have changed, or the page may no longer exist. You can return to Metrico or look at the product.</p>
        <div className="lp-doc-actions">
          <Link href="/" className="lp-btn lp-btn-primary">Return home</Link>
          <Link href="/#product" className="lp-btn lp-btn-secondary">See the product</Link>
        </div>
        <p>Need help finding something? <Link href="/contact">Contact Metrico</Link></p>
      </section>
      <LandingFooter />
    </main>
  );
}
