"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, DataTable, EmptyState, KpiTile, ProductCell, StackedBar, type Column, LoadingState } from "@/shared/design-system";
import { getUnifiedProductAds } from "@/modules/analytics/analytics.api";
import type { UnifiedProductAdsItem, UnifiedProductAdsList } from "@/modules/analytics/unified-analytics.types";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { contributionTag, describeContribution, describeMethods, describeReconciliation, money } from "../product-ads.model";

/* Paid spend by product, from the store's own data. Spend is Mapped (the ad has one product behind it) or Unmapped (never
   spread across products). Unknown is never 0. Contribution before ads uses the same per-line figures as the Money statement
   (overrides, custom cost items and reversals included); it can read Unknown briefly after a cost change. */

export function LiveProductAds({ storeId, currency }: { storeId: string; currency: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<UnifiedProductAdsList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getUnifiedProductAds(storeId, { from: filters.from, to: filters.to, limit: 50 })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load Product × Ads."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  if (error) return <EmptyState title="Could not load Product × Ads" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!data) return <LoadingState />;

  const cur = data.summary.currency || currency;
  const rec = describeReconciliation(data.summary.current.reconciliation, cur);
  const mappedSpend = data.summary.current.reconciliation?.mapped.spend ?? null;
  const unmappedSpend = data.summary.current.reconciliation?.unmapped.spend ?? null;

  const columns: Column<UnifiedProductAdsItem>[] = [
    { key: "p", header: "Product", render: (i) => { const m = describeMethods(i.mapping.mappedSpendByMethod?.current, cur); return <ProductCell productId={i.product.id} title={i.product.title} sub={m || (i.mapping.exactMappedAdCount ? undefined : "No ad is mapped to this product")} />; } },
    { key: "s", header: "Mapped ad spend", align: "end", render: (i) => (i.current.advertising.spend === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : money(i.current.advertising.spend, cur)) },
    { key: "a", header: "Mapped ads", align: "end", render: (i) => i.mapping.exactMappedAdCount },
    { key: "b", header: "Contribution before ads", align: "end", render: (i) => <Contribution value={i.current.commerce.contributionBeforeAds} kind="before" currency={cur} reason={i.current.commerce.unknownReasons?.contributionBeforeAds} lines={i.current.commerce.unknownRevenueLines} /> },
    { key: "c", header: "Contribution after ads", align: "end", render: (i) => <Contribution value={i.current.intelligence.contributionAfterAds} kind="after" currency={cur} reason={i.current.intelligence.unknownReasons?.contributionAfterAds} lines={i.current.commerce.unknownRevenueLines} /> },
  ];

  return (
    <div className="mx-stack" data-testid="product-ads-live">
      <section aria-label="Paid spend">
        <div className="mx-grid">
          <KpiTile label="Total ad spend" state={data.summary.current.reconciliation?.totalSpend == null ? { kind: "unknown" } : { kind: "number", value: data.summary.current.reconciliation.totalSpend }} format={(n) => money(n, cur)} />
          <KpiTile label="Mapped to a product" state={rec.split && mappedSpend !== null ? { kind: "number", value: mappedSpend } : { kind: "unknown" }} format={(n) => money(n, cur)} hint={rec.mapped.share ? `${rec.mapped.share} of spend` : undefined} />
          <KpiTile label="Unmapped" state={rec.split && unmappedSpend !== null ? { kind: "number", value: unmappedSpend } : { kind: "unknown" }} format={(n) => money(n, cur)} hint={rec.unmapped.share ? `${rec.unmapped.share} of spend, never spread over products` : "Never spread over products"} />
        </div>
      </section>

      <Card title="Where the ad spend goes" money>
        <div className="mx-stack">
          {rec.split && mappedSpend !== null && unmappedSpend !== null ? (
            <StackedBar ariaLabel={`Mapped ${money(mappedSpend, cur)}, unmapped ${money(unmappedSpend, cur)}`} segments={[{ label: "Mapped", value: mappedSpend, color: "var(--mx-chart-3)", display: money(mappedSpend, cur) }, { label: "Unmapped", value: unmappedSpend, color: "var(--mx-chart-2)", display: money(unmappedSpend, cur) }]} />
          ) : null}
          {rec.problem ? <p className="mx-note" role="status" data-testid="reconciliation-problem" style={{ margin: 0 }}>{rec.problem}</p> : null}
          <ul className="mx-plain" data-testid="unmapped-reasons" aria-label="Why spend is unmapped">
            {rec.unmapped.reasons.map((r) => (
              <li key={r.key} data-reason={r.key}><strong>{r.label}:</strong> <span data-testid={`unmapped-${r.key}`}>{r.text}</span> <span className="mx-note">{r.help}</span></li>
            ))}
          </ul>
        </div>
      </Card>

      <Card title="Products" padded={false}>
        <DataTable caption="Paid spend and contribution by product" rows={data.items} rowKey={(i) => i.product.id} columns={columns} empty={<EmptyState title="No products with ad spend" description="Products appear here once an ad is mapped to them." />} />
      </Card>
      <p className="mx-note" data-testid="cost-basis-note" style={{ margin: 0 }}>Contribution before ads uses the same per-line figures as the Money statement: cost overrides, custom cost items and cost reversals are included. It shows a value only when every unit sold has a cost, and for a short while after a cost change or a new order it can read Unknown until the figures are rebuilt.</p>
      {data.summary.limitations.length ? <ul className="mx-plain" aria-label="Limits of this data">{data.summary.limitations.map((l) => <li key={l} className="mx-note">{l}</li>)}</ul> : null}
    </div>
  );
}

function Contribution({ value, kind, currency, reason, lines }: { value: number | null; kind: "before" | "after"; currency: string; reason?: string; lines?: number }) {
  const d = describeContribution(value, currency, kind, reason, lines), tag = contributionTag(kind, reason);
  return d.known ? <span>{d.text}</span> : <span title={d.hint ?? undefined}><span className="mx-unknown" data-value-state="unknown">{d.text}</span>{tag ? <> <Badge tone="neutral">{tag}</Badge></> : null}</span>;
}
