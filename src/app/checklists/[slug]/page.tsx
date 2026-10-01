import { notFound } from "next/navigation";
import { ResourceDetailPage } from "@/modules/marketing-site/ResourceDetailPage";
import { checklistPages, findResource } from "@/modules/marketing-site/resources";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return checklistPages.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findResource(checklistPages, slug); if (!page) return {}; return buildPublicMetadata({ title: page.title, description: page.description, path: `/checklists/${slug}`, keywords: ["Shopify checklist", "paid media checklist", page.eyebrow] }); }
export default async function ChecklistPage({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const page = findResource(checklistPages, slug); if (!page) notFound(); return <ResourceDetailPage page={page} path={`/checklists/${slug}`} parentLabel="Checklists" parentHref="/checklists" />; }
