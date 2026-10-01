import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideArticle } from "@/modules/marketing-site/GuideArticle";
import { findGuide, guides } from "@/modules/marketing-site/guides";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

type GuideRouteProps = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: GuideRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = findGuide(slug);
  if (!guide) return { title: "Guide not found", robots: { index: false, follow: false } };
  return buildPublicMetadata({
    title: guide.title,
    description: guide.description,
    path: `/guides/${guide.slug}`,
    keywords: guide.keywords,
    type: "article",
  });
}

export default async function GuidePage({ params }: GuideRouteProps) {
  const { slug } = await params;
  const guide = findGuide(slug);
  if (!guide) notFound();
  return <GuideArticle guide={guide} />;
}
