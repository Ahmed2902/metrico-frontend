import { notFound } from "next/navigation";
import { alternativePages, findPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return alternativePages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const page = findPage(alternativePages, slug); if (!page) return {};
  return buildPublicMetadata({ title: page.title, description: page.description, path: `/alternatives/${slug}`, keywords: ["Shopify analytics alternative", page.eyebrow] });
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const page = findPage(alternativePages, slug); if (!page) notFound();
  return <PublicMarketingPage page={page} path={`/alternatives/${slug}`} parentLabel="Alternatives" parentHref="/alternatives" />;
}
