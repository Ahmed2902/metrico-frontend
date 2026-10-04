import type { Metadata } from "next";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { InteractiveProductDemo } from "@/modules/landing/components/InteractiveProductDemo";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Stride Interactive Demo",
  description: "Explore an illustrative Stride workspace for Shopify commerce, advertising, product, recommendation, and storefront analysis.",
  path: "/demo",
  keywords: ["Stride demo", "Shopify advertising analytics demo", "Shopify commerce intelligence demo"],
});

export default function DemoPage() {
  return (
    <main className="public-site min-h-screen bg-[#f7f7f5] text-[#111216]">
      <LandingNav />
      <section className="px-5 pb-28 pt-20 sm:px-6 md:pb-36 md:pt-28">
        <div className="mx-auto max-w-[1380px]">
          <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:items-end lg:gap-16">
            <div>
              <p className="text-sm font-semibold text-[#5368c9]">Interactive demo</p>
              <h1 className="mt-5 max-w-4xl text-5xl font-semibold leading-[0.96] tracking-[-0.06em] sm:text-6xl md:text-7xl">Explore Stride before you install.</h1>
            </div>
            <div className="max-w-xl lg:justify-self-end">
              <p className="text-lg leading-8 text-[#62666d]">Click through the same illustrative merchant workspace shown on the homepage. Review the overview, recommendations, advertising, products, and storefront journey without connecting a real store.</p>
              <p className="mt-4 text-sm leading-6 text-[#8a8e95]">All values are illustrative. No live merchant information is used on this page.</p>
            </div>
          </div>

          <InteractiveProductDemo />
        </div>
      </section>
      <LandingFooter />
    </main>
  );
}
