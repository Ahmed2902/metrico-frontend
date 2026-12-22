"use client";

import { useEffect, useState } from "react";
import { BarList, Card, KpiTile } from "@/shared/design-system";
import { getMoneyStatement } from "@/modules/business-performance/money-statement.api";
import { isPartial, lineNum } from "@/modules/demo-data/live-home";
import type { Num } from "@/modules/demo-data/types";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import type { AdsChannel } from "../ads-read.api";
import { money, ratio } from "../ads-read.model";
import { adsTotals } from "../ads-totals";

/* What the ad platforms say they drove next to all Shopify sales, the same card as the sample page. Shopify sales are the Money page's net revenue. The two are different measures and are never added. */
export function PlatformVsShopifyCard({ storeId, channels, currency }: { storeId: string; channels: AdsChannel[]; currency: string }) {
  const { filters } = useSharedFilters();
  const [sales, setSales] = useState<{ value: Num; atLeast: boolean } | null>(null);
  useEffect(() => {
    let off = false;
    setSales(null);
    getMoneyStatement(storeId, { from: filters.from, to: filters.to, groupBy: "day", compare: false })
      .then((r) => { if (!off) setSales({ value: lineNum(r.total.revenue.netRevenue, !r.courier.connected), atLeast: isPartial(r.total.revenue.netRevenue) }); })
      .catch(() => { if (!off) setSales({ value: { kind: "unknown" }, atLeast: false }); });
    return () => { off = true; };
  }, [storeId, filters.from, filters.to]);
  const spend = channels.filter((c) => c.connected).every((c) => c.spend.state === "KNOWN" && c.spend.amount !== null) ? channels.reduce((t, c) => t + (c.connected ? c.spend.amount! : 0), 0) : null;
  const t = adsTotals(channels, spend);
  const shopify = sales && "value" in sales.value && typeof sales.value.value === "number" ? sales.value.value : null;
  const m = (n: number) => money(n, currency);
  return (
    <Card title="Platform-reported vs Shopify results" money>
      <div data-testid="platform-vs-shopify">
        <div className="mx-grid">
          <KpiTile label="Platform-reported revenue" state={t.value !== null ? { kind: "number", value: t.value } : { kind: "unknown" }} format={m} hint="What the ad platforms say they drove. Attribution differs by platform." />
          <KpiTile label="Platform-reported ROAS" state={t.roas !== null ? { kind: "number", value: t.roas } : { kind: "unknown" }} format={ratio} />
          {sales ? <KpiTile label="Shopify sales (all channels)" state={sales.value} format={m} hint={sales.atLeast ? "At least: part of it is not known yet." : "Shown separately: not the same measure as platform-reported revenue."} /> : null}
        </div>
        {t.value !== null && shopify !== null ? (
          <div style={{ marginBlockStart: "var(--mx-space-4)" }}>
            <BarList ariaLabel="Platform-reported revenue next to Shopify sales" items={[
              { key: "platform", label: "Reported by the platforms", value: t.value, display: m(t.value), color: "var(--mx-chart-4)" },
              { key: "shopify", label: "Shopify sales", value: shopify, display: m(shopify), color: "var(--mx-chart-3)" },
            ]} />
          </div>
        ) : null}
      </div>
    </Card>
  );
}
