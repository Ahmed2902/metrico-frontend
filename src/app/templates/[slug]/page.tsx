import { notFound } from "next/navigation";
import { ResourceDetailPage } from "@/modules/marketing-site/ResourceDetailPage";
import { findResource, templatePages } from "@/modules/marketing-site/resources";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return templatePages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findResource(templatePages, slug); if (!page) return {}; return buildPublicMetadata({ title: page.title, description: page.description, path: `/templates/${slug}`, keywords: ["Shopify template", "ecommerce template", page.eyebrow] }); }
export default async function TemplatePage({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findResource(templatePages, slug); if (!page) notFound(); return <ResourceDetailPage page={page} path={`/templates/${slug}`} parentLabel="Templates" parentHref="/templates" />; }
