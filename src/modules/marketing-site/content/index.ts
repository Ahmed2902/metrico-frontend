import { comparisonPages } from "./comparisons";
import { hubPages } from "./hubs";
import { integrationPages } from "./integrations";
import { productPages } from "./products";
import type { CommercialPage } from "./types";
import { useCasePages } from "./use-cases";

export const commercialPages: CommercialPage[] = [
  ...hubPages,
  ...productPages,
  ...integrationPages,
  ...useCasePages,
  ...comparisonPages,
];

export const commercialPageByPath = new Map(commercialPages.map((page) => [page.path, page] as const));

export function getCommercialPage(slug: string[]) {
  return commercialPageByPath.get(slug.join("/"));
}
