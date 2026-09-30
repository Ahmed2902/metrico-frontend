import { analyticsAndMetricGuides } from "./analytics-metrics";
import { decisionAndPaidMediaGuides } from "./decisions-paid-media";
import type { Guide } from "./types";

export type { Guide, GuideFaq, GuideSection } from "./types";

export const guides: Guide[] = [...analyticsAndMetricGuides, ...decisionAndPaidMediaGuides];

const duplicateSlugs = guides
  .map((guide) => guide.slug)
  .filter((slug, index, all) => all.indexOf(slug) !== index);

if (duplicateSlugs.length > 0) {
  throw new Error(`Duplicate guide slugs: ${[...new Set(duplicateSlugs)].join(", ")}`);
}

export const guideBySlug = new Map(guides.map((guide) => [guide.slug, guide] as const));

export const guideCategories = [...new Set(guides.map((guide) => guide.category))];

export function findGuide(slug: string) {
  return guideBySlug.get(slug);
}

export function relatedGuides(guide: Guide) {
  return guide.related.flatMap((slug) => {
    const related = findGuide(slug);
    return related ? [related] : [];
  });
}
