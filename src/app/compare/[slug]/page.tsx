import { notFound } from "next/navigation";
import { comparisonPages, findPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return comparisonPages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const page = findPage(comparisonPages, slug); if (!page) return {};
  return buildPublicMetadata({ title: page.title, description: page.description, path: `/compare/${slug}`, keywords: ["Shopify analytics comparison", page.eyebrow] });
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const page = findPage(comparisonPages, slug); if (!page) notFound();
  return <PublicMarketingPage page={page} path={`/compare/${slug}`} parentLabel="Compare" parentHref="/compare" />;
}
