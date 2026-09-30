import { allCommercialPages } from "@/modules/marketing-site/content";
import { glossaryEntries } from "@/modules/marketing-site/glossary";
import { guides } from "@/modules/marketing-site/guides";

function assertUnique(values: string[], label: string) {
  const duplicates = values.filter((value, index) => values.indexOf(value) !== index);
  if (duplicates.length) throw new Error(`Duplicate ${label}: ${[...new Set(duplicates)].join(", ")}`);
}

export function validateMarketingContent() {
  assertUnique(allCommercialPages.map((page) => page.path), "commercial paths");
  assertUnique(guides.map((guide) => guide.slug), "guide slugs");
  assertUnique(glossaryEntries.map((entry) => entry.slug), "glossary slugs");

  const guideSlugs = new Set(guides.map((guide) => guide.slug));
  for (const guide of guides) {
    const missing = guide.related.filter((slug) => !guideSlugs.has(slug));
    if (missing.length) throw new Error(`Unknown related guides for ${guide.slug}: ${missing.join(", ")}`);
  }

  const glossarySlugs = new Set(glossaryEntries.map((entry) => entry.slug));
  for (const entry of glossaryEntries) {
    const missingTerms = entry.relatedTerms.filter((slug) => !glossarySlugs.has(slug));
    const missingGuides = entry.relatedGuides.filter((slug) => !guideSlugs.has(slug));
    if (missingTerms.length) throw new Error(`Unknown related glossary terms for ${entry.slug}: ${missingTerms.join(", ")}`);
    if (missingGuides.length) throw new Error(`Unknown related guides for glossary ${entry.slug}: ${missingGuides.join(", ")}`);
  }

  return true;
}
