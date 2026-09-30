import { notFound } from "next/navigation";
import { guidePages, findKnowledgePage } from "@/modules/marketing-site/knowledge";
import { KnowledgeArticle } from "@/modules/marketing-site/KnowledgeArticle";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return guidePages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findKnowledgePage(guidePages, slug); if (!page) return {}; return buildPublicMetadata({ title: page.title, description: page.description, path: `/guides/${slug}`, type: "article", keywords: ["Shopify guide", "ecommerce analytics", "advertising analytics"] }); }
export default async function Page({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findKnowledgePage(guidePages, slug); if (!page) notFound(); return <KnowledgeArticle page={page} path={`/guides/${slug}`} kind="Guide" />; }
