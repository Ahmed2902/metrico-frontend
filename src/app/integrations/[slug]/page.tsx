import { notFound } from "next/navigation";
import { integrationPages, findPage } from "@/modules/marketing-site/content";
import { PublicMarketingPage } from "@/modules/marketing-site/PublicMarketingPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return integrationPages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const page = findPage(integrationPages, slug); if (!page) return {};
  return buildPublicMetadata({ title: page.title, description: page.description, path: `/integrations/${slug}`, keywords: ["Shopify integrations", page.eyebrow, "ecommerce analytics"] });
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const page = findPage(integrationPages, slug); if (!page) notFound();
  return <PublicMarketingPage page={page} path={`/integrations/${slug}`} parentLabel="Integrations" parentHref="/integrations" />;
}
