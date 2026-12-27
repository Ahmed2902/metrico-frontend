"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Badge, Button, Card, KpiTile, LoadingState } from "@/shared/design-system";
import { getUnifiedProductAdsDetail } from "@/modules/analytics/analytics.api";
import type { UnifiedProductAdsDetail } from "@/modules/analytics/unified-analytics.types";
import { DecisionBlock } from "@/modules/advisor/DecisionBlock";
import { getFindingDetail, getFindingsFeed, type EvidenceItem, type FindingDetail, type FindingItem } from "@/modules/advisor/advisor-feed.api";
import { formatEvidence } from "@/modules/advisor/advisor-feed.model";
import { useBillingAccess } from "@/modules/billing/BillingAccess";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getForecastItem, type ForecastItem } from "../forecast.api";
import { getDemoForecast, getDemoProductAds } from "../demo-products.api";
import { useSession } from "@/modules/session/SessionProvider";
import { formatStoreDate } from "@/shared/lib/store-time";
import { LEAD_TIME_HREF, ProductLeadTimes } from "./LeadTimes";
import { useDemoScenario } from "@/modules/demo-data/scenario";
import { money, percent } from "../product-ads.model";
import { campaignsOf, coverOf, decisionsFor, leadTimeOf, orderAdvice, spendShare, stockLines } from "../stock-ads.model";

const CAMPAIGNS_HREF = "/app/ads?tab=campaigns";
const MAPPING_HREF = "/app/ads?tab=creatives";

type Variant = { id: string; title: string; displayName?: string | null; sku?: string | null };
type Loaded = { items: ForecastItem[]; failed: number; ads: UnifiedProductAdsDetail | null; adsError: string | null; decisions: { finding: FindingItem; detail: FindingDetail | null }[]; decisionsError: string | null };

/** Demo: the forecast of the product's variants from the server's demo inventory (the same forecast a real store reads, over simulated stock and sales). */
async function demoForecasts(storeId: string, productId: string) {
  try {
    const list = await getDemoForecast(storeId);
    return list.items.filter((i) => i.product.id === productId).map((item) => ({ status: "fulfilled" as const, value: { item } }));
  } catch (reason) { return [{ status: "rejected" as const, reason }]; }
}

/* A product's stock next to the ads running on it: days of cover, the lead time and supplier (with where each came from), the campaigns mapped to it, its share of
   the mapped ad spend, and the decision that joins them. Cover or lead time that is not known says what is missing and where to fill it: never 0. A role that cannot see
   money gets the stock and no spend; a plan without ad-level reads gets the stock and the decision, with a note where the ads would be. */
export function LiveStockAds({ storeId, productId, variants, currency, demo = false, onPlanningSaved }: { storeId: string; productId: string; variants: Variant[]; currency: string; /** Read the server's demo dataset (its forecast, ads and findings) instead of the real store's. */ demo?: boolean; /** The product's days were changed, so what was worked out from them is old. */ onPlanningSaved?: () => void }) {
  const { filters } = useSharedFilters();
  const [scenario] = useDemoScenario(storeId);
  const canMoney = useCanViewMoney();
  const access = useBillingAccess();
  // Ad-level reads are a Pro entitlement. While the plan is not known (loading, or the check failed) the server still decides, so the part shows.
  const adLevel = !access.billing || access.loading || Boolean(access.error) || access.advertising;
  const [data, setData] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { store } = useSession(), [said, setSaid] = useState("");
  // After the days are saved the old answer stays until the new one is in, so the form and its message do not jump.
  const keep = useRef(false);
  const variantKey = variants.map((v) => v.id).join(",");
  useEffect(() => {
    let cancelled = false;
    if (!keep.current) setData(null);
    keep.current = false;
    (async () => {
      const ids = variants.slice(0, 10).map((v) => v.id);
      const range = { from: filters.from, to: filters.to };
      const [forecasts, ads, feed] = await Promise.all([
        demo ? demoForecasts(storeId, productId) : Promise.allSettled(ids.map((id) => getForecastItem(storeId, id))),
        canMoney && adLevel ? (demo ? getDemoProductAds(storeId, productId, range) : getUnifiedProductAdsDetail(storeId, productId, range)).then((d) => ({ d }), (e: unknown) => ({ e })) : Promise.resolve(null),
        getFindingsFeed(storeId, { status: "OPEN", pageSize: 50 }).then((f) => ({ f }), (e: unknown) => ({ e })),
      ]);
      const items = forecasts.flatMap((r) => (r.status === "fulfilled" ? [r.value.item] : []));
      const findings = feed && "f" in feed ? feed.f.items.filter((i): i is FindingItem => i.kind === "FINDING") : [];
      const mine = decisionsFor(findings, productId, ids).slice(0, 3);
      // The evidence behind each decision carries the cover and lead time it rests on.
      const decisions = await Promise.all(mine.map(async (finding) => ({ finding, detail: await getFindingDetail(storeId, finding.id).catch(() => null) })));
      return { items, failed: forecasts.length - items.length, ads: ads && "d" in ads ? ads.d : null, adsError: ads && "e" in ads ? (ads.e instanceof Error ? ads.e.message : "Could not load the ads for this product.") : null, decisions, decisionsError: feed && "e" in feed ? (feed.e instanceof Error ? feed.e.message : "Could not load the decisions.") : null } satisfies Loaded;
    })().then((d) => { if (!cancelled) setData(d); }).catch(() => { if (!cancelled) setData({ items: [], failed: variants.length, ads: null, adsError: null, decisions: [], decisionsError: "Could not load the stock for this product." }); });
    return () => { cancelled = true; };
  }, [storeId, productId, variantKey, filters.from, filters.to, canMoney, adLevel, attempt, demo, scenario]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <Card title="Stock and ads"><LoadingState lines={2} compact /></Card>;
  const cover = coverOf(data.items);
  // The variant that sets the cover is also the one whose lead time matters most.
  const driver = data.items.length ? data.items.reduce((a, b) => ((a.forecast.daysOfCover ?? Infinity) <= (b.forecast.daysOfCover ?? Infinity) ? a : b)) : null;
  const lead = leadTimeOf(driver);
  const advice = orderAdvice(driver, (d) => formatStoreDate(d, store?.ianaTimezone ?? "UTC", { month: "short", day: "numeric" }));
  const campaigns = campaignsOf(data.ads);
  const cur = data.ads?.summary?.currency || currency;
  const spend = data.ads?.current?.advertising?.spend ?? null;
  const share = spendShare(spend, data.ads?.summary?.current?.reconciliation?.mapped.spend ?? null);
  return (
    <Card title="Stock and ads">
      <div className="mx-stack" data-testid="stock-ads">
        <div className="mx-grid">
          <KpiTile label="Days of cover" state={cover.days === null ? { kind: "unknown" } : { kind: "number", value: cover.days }} format={() => cover.text} hint={cover.missing ?? (cover.worst ? `Least cover: ${cover.worst}` : "At the recent pace of sales")} />
          <KpiTile label="Lead time" state={lead.days === null ? { kind: "unknown" } : { kind: "number", value: lead.days }} format={() => lead.text} hint={lead.days === null ? "Not saved" : `${lead.source}${lead.confirmed ? ", confirmed" : ", not confirmed"}`} />
          <KpiTile label="Supplier" state={lead.supplier ? { kind: "number", value: 0 } : { kind: "unknown" }} format={() => lead.supplier ?? "Unknown"} hint={lead.supplier ? lead.supplierSource ?? undefined : "No supplier saved"} />
        </div>
        {cover.missing ? <p className="mx-note" style={{ margin: 0 }} data-testid="stock-cover-missing">{cover.missing} <Link className="mx-card-link" href="/app/business?tab=products&view=inventory">Open Inventory</Link></p> : null}
        {lead.missing ? <p className="mx-note" style={{ margin: 0 }} data-testid="stock-lead-missing">{lead.missing} <Link className="mx-card-link" href={LEAD_TIME_HREF}>Set the days for every product</Link></p> : null}
        {advice ? <p style={{ margin: 0 }} data-testid="stock-order-advice"><Badge tone={advice.tone}>{advice.label}</Badge> {advice.text}</p> : null}
        <ProductLeadTimes storeId={storeId} productId={productId} role={store?.role} demo={demo} variantsWithOwn={data.items.filter((i) => i.planningSources.leadTimeDays === "VARIANT" || i.planningSources.safetyBufferDays === "VARIANT").length}
          onSaved={() => { setSaid("Saved. The advice above now uses your days."); keep.current = true; setAttempt((n) => n + 1); onPlanningSaved?.(); }} />
        <p role="status" className="mx-note mx-lead-said">{said}</p>
        {cover.variants.length > 1 ? (
          <ul className="mx-plain" aria-label="Cover by variant" data-testid="stock-variants">
            {cover.variants.map((v) => <li key={v.id}><strong>{v.name}</strong> <span className="mx-note">{v.cover}</span>{v.reorder ? <> <Badge tone={v.reorder === "Reorder now" ? "danger" : "warning"}>{v.reorder}</Badge></> : null}</li>)}
          </ul>
        ) : null}
        {data.failed > 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="stock-partial">{data.failed} of {variants.length} variants could not be read, so the cover may be shorter than shown. <Button variant="ghost" onClick={() => setAttempt(attempt + 1)}>Try again</Button></p> : null}

        <section aria-label="Ads on this product" data-testid="stock-ads-campaigns">
          <h3 className="mx-section-title">Ads running on it</h3>
          {!canMoney ? <p className="mx-note" style={{ margin: 0 }}>Ad spend: Not available for your role.</p>
            : !adLevel ? <p className="mx-note" style={{ margin: 0 }} data-testid="stock-ads-pro">Which ads run on a product is included in Pro.</p>
            : data.adsError ? <p role="alert" className="mx-note" style={{ margin: 0 }}>{data.adsError} <Button variant="ghost" onClick={() => setAttempt(attempt + 1)}>Try again</Button></p>
            : campaigns.length === 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="stock-ads-none">No ad is mapped to this product, so Metrico cannot say which campaigns push it. <Link className="mx-card-link" href={MAPPING_HREF}>Map ads to products</Link></p>
            : (
              <>
                <p style={{ margin: 0 }} data-testid="stock-ads-spend">Mapped ad spend {spend === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : <strong>{money(spend, cur)}</strong>}{share !== null ? <span className="mx-note"> · {percent(share)} of the spend mapped to products</span> : null}</p>
                <ul className="mx-plain" data-testid="stock-campaigns">
                  {campaigns.map((c) => <li key={`${c.provider}:${c.id}`}><Link className="mx-card-link" href={CAMPAIGNS_HREF}>{c.name}</Link> <span className="mx-note">· {c.ads} {c.ads === 1 ? "ad" : "ads"} mapped</span></li>)}
                </ul>
                <p className="mx-note" style={{ margin: 0 }}>Only ads with a confident, single-product mapping are listed. Shared or ambiguous ads never count towards one product.</p>
              </>
            )}
        </section>

        {data.decisionsError ? <p className="mx-note" style={{ margin: 0 }} role="status">Decisions could not be read ({data.decisionsError}).</p> : null}
        {data.decisions.length ? (
          <section aria-label="What to do" data-testid="stock-decisions">
            <h3 className="mx-section-title">What to do</h3>
            {data.decisions.map(({ finding, detail }) => {
              const evidence: EvidenceItem[] = detail?.evidence ?? [];
              return <DecisionBlock key={finding.id} decision={finding.decision!} currency={currency} full testid={`stock-decision-${finding.id}`} stock={stockLines(finding.decision, evidence, (e) => formatEvidence(e, currency))} />;
            })}
            <Link className="mx-card-link" href="/app/advisor">Open the Advisor</Link>
          </section>
        ) : null}
      </div>
    </Card>
  );
}
