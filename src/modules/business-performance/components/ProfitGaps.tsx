"use client";

import { useEffect, useState } from "react";
import { missingView } from "@/modules/profit-and-loss/profit-and-loss.model";
import { getDataQuality, type DqItem } from "@/modules/reports/data-quality.api";
import { useSession } from "@/modules/session/SessionProvider";
import { FixBox, type FixLine } from "@/shared/design-system/kit";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { moneyAllowed } from "@/shared/lib/money-access";
import { storeToday } from "@/shared/lib/store-time";

/** The server's data quality items that keep net profit from being known, and the same thing in the words of Profit and loss. */
const CODE: Record<string, string> = { COGS_MISSING: "PRODUCT_COST", GATEWAY_WITHOUT_FEE_RULE: "PAYMENT_FEE", FX_RATE_UNAVAILABLE: "ADS_OTHER_CURRENCY" };
export const gapLines = (items: DqItem[], counted: boolean): FixLine[] => items.flatMap((i) => (CODE[i.code] ? [missingView({ code: CODE[i.code]!, count: counted ? i.count : null, fixPath: null })] : []));

/* What net profit waits for, said once at the top of a page of real data. Each figure below it then only shows its mark. The list is read apart: when it cannot be read, the page still shows
   what it knows itself (an ad account whose spend was not read). */
export function ProfitGaps({ adWarnings = [] }: { /** A channel that stopped, in the server's words. */ adWarnings?: string[] }) {
  const { store } = useSession();
  const { filters, timeZone } = useSharedFilters();
  const id = store?.id, days = Math.min(365, Math.max(1, filters.days));
  // The list always ends today. For older dates it still says what is missing, without a count that belongs to other days.
  const counted = filters.to >= storeToday(timeZone);
  const [items, setItems] = useState<DqItem[]>([]);
  useEffect(() => {
    if (!id || !moneyAllowed()) return;
    let cancelled = false;
    setItems([]);
    getDataQuality(id, days).then((d) => { if (!cancelled) setItems(d.items); }, () => { /* The page says what it knows itself. */ });
    return () => { cancelled = true; };
  }, [id, days]);
  if (!moneyAllowed()) return null;
  const ads: FixLine[] = adWarnings.map((text) => ({ id: text, text, fix: { label: "Open Connections", href: "/app/integrations" } }));
  return <FixBox id="profit-gaps" title="Net profit is not known yet" items={[...gapLines(items, counted), ...ads]} testId="profit-gaps" />;
}
