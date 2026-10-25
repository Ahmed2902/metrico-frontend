"use client";
import {
  getUnifiedAdvertisingOverview,
  unifiedRangeKey,
} from "@/modules/analytics/analytics.api";
import type { ReactNode } from "react";
import { getAdvertisingDaily } from "../advertising-daily.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import {
  MetricStrip,
  ReportPanel,
} from "@/shared/components/merchant/Workspace";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import type { MarketingScope } from "./MarketingWorkspace";
export function AdvertisingSummary({ scope }: { scope: MarketingScope }) {
  const query = scope.request;
  const data = useApiResource(
    scope.store
      ? `advertising-summary:${scope.store.id}:${unifiedRangeKey(query)}`
      : null,
    () => getUnifiedAdvertisingOverview(scope.store!.id, query),
  );
  const buckets = new Map<
    string,
    NonNullable<typeof data.data>["providerEvidence"]
  >();
  for (const row of data.data?.providerEvidence ?? []) {
    const key = row.currency ?? "Unknown currency";
    buckets.set(key, [...(buckets.get(key) ?? []), row]);
  }
  return (
    <>
      {[...buckets].map(([currency, rows]) => {
        const spend = rows.every(
          (r) => r.current.spend != null && r.current.evidenceAvailable,
        )
          ? rows.reduce((n, r) => n + r.current.spend!, 0)
          : null;
        const sales = rows.every(
          (r) =>
            r.current.providerConversionValue != null &&
            r.current.evidenceAvailable,
        )
          ? rows.reduce((n, r) => n + r.current.providerConversionValue!, 0)
          : null;
        const conversions = rows.every(
          (r) =>
            r.current.providerConversions != null &&
            r.current.evidenceAvailable,
        )
          ? rows.reduce((n, r) => n + r.current.providerConversions!, 0)
          : null;
        return (
          <MetricStrip
            key={currency}
            items={[
              {
                label: `Spend · ${currency}`,
                value:
                  currency !== "Unknown currency" && spend != null
                    ? formatMoney(spend, currency)
                    : "—",
              },
              {
                label: `Channel-reported sales · ${currency}`,
                value:
                  currency !== "Unknown currency" && sales != null
                    ? formatMoney(sales, currency)
                    : "—",
                tone: "info",
              },
              {
                label: "Reported ROAS",
                value: formatRatio(
                  spend && sales != null ? sales / spend : null,
                ),
                tone: "warning",
              },
              {
                label: "Reported conversions",
                value: conversions == null ? "—" : formatNumber(conversions),
              },
            ]}
          />
        );
      })}
      {data.error ? (
        <p className="report-error">
          Advertising summary could not be loaded.{" "}
          <button onClick={() => void data.reload()}>Retry</button>
        </p>
      ) : null}
    </>
  );
}
export function AdvertisingTrend({
  scope,
  adId,
  campaignId,
  campaignName,
  currency,
  action,
  showSummary = false,
}: {
  scope: MarketingScope;
  adId?: string;
  campaignId?: string;
  campaignName?: string;
  currency?: string | null;
  action?: ReactNode;
  showSummary?: boolean;
}) {
  const selected =
    currency ?? scope.request.currency ?? scope.store?.currencyCode;
  const query = { ...scope.request, currency: selected, adId, campaignId };
  const data = useApiResource(
    scope.store
      ? `advertising-trend:${scope.store.id}:${unifiedRangeKey(query)}:${adId ?? ""}:${campaignId ?? ""}`
      : null,
    () => getAdvertisingDaily(scope.store!.id, query),
  );
  const points = data.data?.points.filter((p) => p.currency === selected) ?? [];
  const sum = (metric: "spend" | "purchaseValue" | "purchases") =>
    points.length && points.every((point) => point[metric] != null)
      ? points.reduce((total, point) => total + point[metric]!, 0)
      : null;
  const spend = sum("spend");
  const sales = sum("purchaseValue");
  const conversions = sum("purchases");
  const money = (value: number | null) =>
    value != null && selected ? formatMoney(value, selected) : "—";
  return (
    <>
      {showSummary ? (
        <MetricStrip
          items={[
            {
              label: "Campaign spend",
              value: money(spend),
              detail: campaignName,
            },
            {
              label: "Channel-reported sales",
              value: money(sales),
              tone: "info",
            },
            {
              label: "Reported ROAS",
              value: formatRatio(
                spend != null && spend > 0 && sales != null
                  ? sales / spend
                  : null,
              ),
              tone: "warning",
            },
            {
              label: "Reported conversions",
              value: conversions != null ? formatNumber(conversions) : "—",
            },
          ]}
        />
      ) : null}
      <ReportPanel
        title="Spend & channel-reported sales"
        description={[campaignName, selected].filter(Boolean).join(" · ")}
        action={action}
      >
        {data.error ? (
          <p className="report-error">
            Daily performance could not be loaded.{" "}
            <button onClick={() => void data.reload()}>Retry</button>
          </p>
        ) : points.length ? (
          <div className="report-body">
            <SimpleLineChart
              height={220}
              labels={points.map((p) => p.date)}
              series={[
                {
                  key: "spend",
                  label: "Spend",
                  values: points.map((p) => p.spend),
                  tone: "commerce",
                  format: (v) => formatMoney(v, selected!),
                },
                {
                  key: "sales",
                  label: "Channel-reported sales",
                  values: points.map((p) => p.purchaseValue),
                  tone: "warning",
                  format: (v) => formatMoney(v, selected!),
                },
              ]}
            />
          </div>
        ) : (
          <p className="report-empty">
            {data.loading
              ? "Loading daily performance…"
              : "No daily performance for this selection."}
          </p>
        )}
      </ReportPanel>
    </>
  );
}
