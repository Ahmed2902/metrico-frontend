import { notFound } from "next/navigation";
import { productPages, findPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return productPages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const page = findPage(productPages, slug); if (!page) return {};
  return buildPublicMetadata({ title: page.title, description: page.description, path: `/product/${slug}`, keywords: ["Shopify analytics", "advertising intelligence", page.eyebrow] });
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const page = findPage(productPages, slug); if (!page) notFound();
  return <PublicMarketingPage page={page} path={`/product/${slug}`} parentLabel="Product" parentHref="/features" />;
}
