import Link from "next/link";
import { redirect } from "next/navigation";
import { SHOPIFY_LISTING_URL } from "@/shared/config/shopify";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";

export const metadata = buildPublicMetadata({ title: "Install Metrico on Shopify", description: "Find Metrico on the Shopify App Store.", path: "/install" });

/* With a listing configured every "Install on Shopify" button goes straight to it and this page just forwards.
   Without one, this is the whole page: where to find Metrico, and a way to reach us. */
export default function InstallPage() {
  if (SHOPIFY_LISTING_URL) redirect(SHOPIFY_LISTING_URL);
  return (
    <main className="lp-dark min-h-screen">
      <LandingNav />
      <section className="lp-container" style={{ paddingBlock: "6rem" }} aria-labelledby="install-title">
        <h1 id="install-title" className="text-4xl font-medium leading-[1.2] tracking-[-0.05em] md:text-5xl">Find Metrico on the Shopify App Store</h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-[var(--lp-text-2)]">Metrico installs from the Shopify App Store. Search for Metrico there, or open it from Shopify Admin if it is already installed.</p>
        <p className="mt-6 text-sm text-[var(--lp-text-2)]">Need a hand? <Link href="/contact" className="font-medium text-[var(--lp-text)] underline underline-offset-4">Contact support</Link>.</p>
      </section>
      <LandingFooter />
    </main>
  );
}
