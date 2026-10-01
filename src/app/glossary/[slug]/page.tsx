import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GlossaryEntryPage } from "@/modules/marketing-site/GlossaryEntryPage";
import { findGlossaryEntry, glossaryEntries } from "@/modules/marketing-site/glossary";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

type GlossaryRouteProps = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return glossaryEntries.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: GlossaryRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const entry = findGlossaryEntry(slug);
  if (!entry) return { title: "Definition not found", robots: { index: false, follow: false } };
  const displayName = entry.abbreviation ? `${entry.term} (${entry.abbreviation})` : entry.term;
  return buildPublicMetadata({
    title: `${displayName}: Definition, Formula & Context`,
    description: entry.shortDefinition,
    path: `/glossary/${entry.slug}`,
    keywords: [entry.term, ...(entry.abbreviation ? [entry.abbreviation] : []), "Shopify analytics glossary", "ecommerce advertising"],
  });
}

export default async function GlossaryDefinitionPage({ params }: GlossaryRouteProps) {
  const { slug } = await params;
  const entry = findGlossaryEntry(slug);
  if (!entry) notFound();
  return <GlossaryEntryPage entry={entry} />;
}
