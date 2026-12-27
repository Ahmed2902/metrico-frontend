"use client";

import { Card } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { moneyAllowed } from "@/shared/lib/money-access";
import type { ProfitWhy } from "@/modules/demo-data/types";

/* The server's own sentences, as they come and in their order: nothing is added or worked out here. They are about one pair of periods, so they show only while the page compares with that one
   (not with last year, and not with comparing turned off). */
export function WhyMoved({ why }: { why: ProfitWhy | null | undefined }) {
  const { filters } = useSharedFilters();
  const c = filters.comparison;
  if (!why || !c || c.from !== why.from || c.to !== why.to || !moneyAllowed()) return null;
  return <Card title="Why profit moved"><ul className="mx-plain" style={{ display: "grid", gap: 6 }} data-testid="why-moved">{why.lines.map((line, i) => <li key={i}>{line}</li>)}</ul></Card>;
}
