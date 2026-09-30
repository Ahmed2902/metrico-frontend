import { notFound } from "next/navigation";
import { glossaryPages, findKnowledgePage } from "@/modules/marketing-site/knowledge";
import { KnowledgeArticle } from "@/modules/marketing-site/KnowledgeArticle";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return glossaryPages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findKnowledgePage(glossaryPages, slug); if (!page) return {}; return buildPublicMetadata({ title: page.title, description: page.description, path: `/glossary/${slug}`, type: "article", keywords: ["Shopify glossary", "paid media glossary", slug] }); }
export default async function Page({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findKnowledgePage(glossaryPages, slug); if (!page) notFound(); return <KnowledgeArticle page={page} path={`/glossary/${slug}`} kind="Glossary" />; }
