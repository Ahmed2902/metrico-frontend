"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Card } from "@/shared/design-system";
import { getUnifiedProductAdsDetail } from "@/modules/analytics/analytics.api";
import { useBillingAccess } from "@/modules/billing/BillingAccess";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getDemoProductAds } from "../demo-products.api";
import { addsUp, breakdownOf, marginOf, marginText, type LineState } from "../product-margin.model";
import type { PerformanceRow } from "../product-performance.model";

const TONE: Record<LineState, "success" | "warning" | "neutral"> = { KNOWN: "success", PARTIAL: "warning", UNKNOWN: "neutral" };
const STATE_LABEL: Record<LineState, string> = { KNOWN: "Known", PARTIAL: "Partly known", UNKNOWN: "Unknown" };

/* From sales to contribution for one product: net revenue, minus product cost, equals contribution before ads; minus the ad spend mapped to it, equals contribution after ads.
   Every line has its own state and, when something is missing, says what to add and where. A result is known only when everything feeding it is. */
export function ProductBreakdown({ storeId, productId, row, currency, demo = false }: { storeId: string; productId: string; row: PerformanceRow; currency: string; /** Read the mapped ad spend from the server's demo dataset. */ demo?: boolean }) {
  const { filters } = useSharedFilters();
  const access = useBillingAccess();
  // Ad-level reads are a Pro entitlement. While the plan is not known (loading, or the check failed) the server still decides.
  const adLevel = !access.billing || access.loading || Boolean(access.error) || access.advertising;
  const [ad, setAd] = useState<{ spend: number | null; failed: boolean } | null>(null);
  useEffect(() => {
    let cancelled = false;
    setAd(null);
    if (!adLevel) return;
    (demo ? getDemoProductAds(storeId, productId, { from: filters.from, to: filters.to }) : getUnifiedProductAdsDetail(storeId, productId, { from: filters.from, to: filters.to }))
      .then((d) => { if (!cancelled) setAd({ spend: d.current?.advertising?.spend ?? null, failed: false }); })
      .catch(() => { if (!cancelled) setAd({ spend: null, failed: true }); });
    return () => { cancelled = true; };
  }, [storeId, productId, filters.from, filters.to, adLevel, demo]);
  const lines = breakdownOf(row, ad?.spend ?? null, currency);
  const margin = marginOf(row);
  return (
    <Card title="From sales to contribution" padded={false} money>
      <div data-testid="product-breakdown" data-adds-up={addsUp(lines)}>
        <ul className="mx-evidence">
          {lines.map((l) => (
            <li key={l.key} data-testid={`breakdown-${l.key}`} data-state={l.state}>
              <span className="mx-evidence-label">{l.sign} {l.label}</span>
              <span className="mx-evidence-value">
                {l.state === "UNKNOWN" ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : <span>{l.state === "PARTIAL" ? "At least " : ""}{l.text.replace(/^At least /, "")}</span>}
                <Badge tone={TONE[l.state]}>{STATE_LABEL[l.state]}</Badge>
                {l.key === "adSpend" && !adLevel ? <span className="mx-note" data-testid="breakdown-ads-pro">Which ads run on a product is included in Pro.</span> : l.note ? <span className="mx-note">{l.note}{l.fixHref ? <> <Link className="mx-card-link" href={l.fixHref}>Add cost</Link></> : null}</span> : null}
              </span>
            </li>
          ))}
        </ul>
        <p className="mx-note" style={{ margin: 0, padding: "var(--mx-space-3) var(--mx-space-4)" }} data-testid="breakdown-margin">Margin before ads: {margin === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : <strong>{marginText(margin)}</strong>}. Returns and discounts are already taken off net revenue. Payment fees and shipping are not split out per product yet.</p>
      </div>
    </Card>
  );
}
