import { calculators } from "@/modules/marketing-site/calculators";
import { allCommercialPages } from "@/modules/marketing-site/content";
import { glossaryEntries } from "@/modules/marketing-site/glossary";
import { guides } from "@/modules/marketing-site/guides";
import { audiencePages, checklistPages, docsPages, templatePages } from "@/modules/marketing-site/resources";

function assertUnique(values: string[], label: string) {
  const duplicates = values.filter((value, index) => values.indexOf(value) !== index);
  if (duplicates.length) throw new Error(`Duplicate ${label}: ${[...new Set(duplicates)].join(", ")}`);
}

export function validateMarketingContent() {
  assertUnique(allCommercialPages.map((page) => page.path), "commercial paths");
  assertUnique(guides.map((guide) => guide.slug), "guide slugs");
  assertUnique(glossaryEntries.map((entry) => entry.slug), "glossary slugs");
  assertUnique(calculators.map((item) => item.slug), "calculator slugs");
  assertUnique(templatePages.map((item) => item.slug), "template slugs");
  assertUnique(checklistPages.map((item) => item.slug), "checklist slugs");
  assertUnique(docsPages.map((item) => item.slug), "documentation slugs");
  assertUnique(audiencePages.map((item) => item.slug), "audience slugs");

  const publicPaths = [
    ...allCommercialPages.map((page) => page.path),
    ...guides.map((guide) => `/guides/${guide.slug}`),
    ...glossaryEntries.map((entry) => `/glossary/${entry.slug}`),
    ...calculators.map((item) => `/tools/${item.slug}`),
    ...templatePages.map((item) => `/templates/${item.slug}`),
    ...checklistPages.map((item) => `/checklists/${item.slug}`),
    ...docsPages.map((item) => `/docs/${item.slug}`),
    ...audiencePages.map((item) => `/for/${item.slug}`),
  ];
  assertUnique(publicPaths, "public marketing paths");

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
