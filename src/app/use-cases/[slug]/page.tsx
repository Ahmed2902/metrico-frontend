import { notFound } from "next/navigation";
import { useCasePages, findPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return useCasePages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const page = findPage(useCasePages, slug); if (!page) return {};
  return buildPublicMetadata({ title: page.title, description: page.description, path: `/use-cases/${slug}`, keywords: ["Shopify use case", "paid media", page.eyebrow] });
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const page = findPage(useCasePages, slug); if (!page) notFound();
  return <PublicMarketingPage page={page} path={`/use-cases/${slug}`} parentLabel="Use cases" parentHref="/use-cases" />;
}
