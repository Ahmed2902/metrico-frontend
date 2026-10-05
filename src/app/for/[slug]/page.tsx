import { notFound } from "next/navigation";
import { ResourceDetailPage } from "@/modules/marketing-site/ResourceDetailPage";
import { audiencePages, findResource } from "@/modules/marketing-site/resources";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return audiencePages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findResource(audiencePages, slug); if (!page) return {}; return buildPublicMetadata({ title: page.title, description: page.description, path: `/for/${slug}`, keywords: ["Shopify brands", "ecommerce analytics", page.eyebrow] }); }
export default async function AudiencePage({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findResource(audiencePages, slug); if (!page) notFound(); return <ResourceDetailPage page={page} path={`/for/${slug}`} parentLabel="Who Metrico is for" parentHref="/for" />; }
