import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CommercialPage } from "@/modules/marketing-site/components/CommercialPage";
import { commercialPages, getCommercialPage } from "@/modules/marketing-site/content";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

type MarketingRouteProps = {
  params: Promise<{ slug: string[] }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return commercialPages.map((page) => ({ slug: page.path.split("/") }));
}

export async function generateMetadata({ params }: MarketingRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const page = getCommercialPage(slug);
  if (!page) return { title: "Not found", robots: { index: false, follow: false } };

  return buildPublicMetadata({
    title: page.title,
    description: page.description,
    path: `/${page.path}`,
    keywords: page.keywords,
  });
}

export default async function MarketingRoute({ params }: MarketingRouteProps) {
  const { slug } = await params;
  const page = getCommercialPage(slug);
  if (!page) notFound();

  return <CommercialPage page={page} />;
}
