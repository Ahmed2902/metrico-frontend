import { notFound } from "next/navigation";
import { ResourceDetailPage } from "@/modules/marketing-site/ResourceDetailPage";
import { docsPages, findResource } from "@/modules/marketing-site/resources";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return docsPages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findResource(docsPages, slug); if (!page) return {}; return buildPublicMetadata({ title: page.title, description: page.description, path: `/docs/${slug}`, keywords: ["Metrico docs", "Shopify analytics documentation", page.eyebrow] }); }
export default async function DocsDetailPage({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findResource(docsPages, slug); if (!page) notFound(); return <ResourceDetailPage page={page} path={`/docs/${slug}`} parentLabel="Documentation" parentHref="/docs" />; }
