"use client";
import Link from "next/link";
import {
  getUnifiedPaidEntities,
  unifiedListKey,
} from "@/modules/analytics/analytics.api";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import {
  WorkspacePage,
  MetricStrip,
  ReportPanel,
} from "@/shared/components/merchant/Workspace";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import {
  MarketingAdMedia,
  MarketingState,
  useMarketingScope,
} from "./MarketingWorkspace";
import { EntityDetails, spend } from "./MarketingCampaigns";
import { ProductLinkEditor } from "./MarketingProductLinks";
import { AdvertisingTrend } from "./AdvertisingReport";
import { AnalyticsPeriodSelect } from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { formatMoney } from "@/shared/lib/format";
export function MerchantAdDetail({ adId }: { adId: string }) {
  const scope = useMarketingScope();
  const query = { ...scope.request, entityId: adId, page: 1, limit: 1 };
  const resource = useApiResource(
    scope.store ? `ad-record:${scope.store.id}:${unifiedListKey(query)}` : null,
    () => getUnifiedPaidEntities(scope.store!.id, "ads", query),
  );
  const item = resource.data?.items.find((i) => i.entity.id === adId);
  if (!scope.store) return null;
  return (
    <WorkspacePage
      title={item?.entity.name ?? "Ad details"}
      description={
        item
          ? `${item.entity.campaign?.name ?? ""}${item.entity.group ? ` · ${item.entity.group.name}` : ""}`
          : undefined
      }
      actions={
        <AnalyticsPeriodSelect
          value={scope.period}
          timeZone={scope.timeZone}
          onChange={scope.changePeriod}
        />
      }
    >
      <div className="report-breadcrumb">
        <Link href={scope.href("/app/ads/ads")}>Ads & destinations</Link> / Ad
        details
      </div>
      <MarketingState resource={resource} title="Ad" />
      {item ? (
        <div className="mx-ad-detail">
          <StatusBadge
            status={
              item.entity.effectiveStatus ?? item.entity.status ?? "UNKNOWN"
            }
          />
          <MetricStrip
            items={[
              { label: "Spend", value: spend(item) },
              {
                label: "Clicks",
                value: item.current.clicks ?? "—",
                tone: "info",
              },
              {
                label: "Reported conversions",
                value: item.current.providerConversions ?? "—",
              },
              {
                label: "Channel-reported sales",
                value:
                  item.current.providerConversionValue != null && item.currency
                    ? formatMoney(
                        item.current.providerConversionValue,
                        item.currency,
                      )
                    : "—",
                tone: "warning",
              },
              {
                label: "Reported ROAS",
                value: formatRatio(item.current.providerRoas),
              },
            ]}
          />
          <div className="ad-detail-layout">
            <ReportPanel title="Creative">
              <MarketingAdMedia item={item} />
              {typeof item.entity.metadata.adText === "string" ? (
                <p className="report-note">{item.entity.metadata.adText}</p>
              ) : null}
            </ReportPanel>
            <div className="workspace-page">
              <AdvertisingTrend
                scope={scope}
                adId={item.entity.id}
                currency={item.currency}
              />
              <ReportPanel title="Delivery & costs">
                <EntityDetails item={item} />
              </ReportPanel>
            </div>
          </div>
          <ReportPanel title="Destination">
            <ProductLinkEditor
              compact
              key={`${scope.mode}:${item.entity.id}`}
              item={item}
              scope={scope}
              onSaved={resource.reload}
              next={() => void resource.reload()}
            />
          </ReportPanel>
          {item.videoRetention?.current ? (
            <ReportPanel title="Video performance">
              <MetricStrip
                items={[
                  {
                    label: "Reached 25%",
                    value:
                      item.videoRetention.current.rates.to25 == null
                        ? "—"
                        : `${(item.videoRetention.current.rates.to25 * 100).toFixed(1)}%`,
                  },
                  {
                    label: "Completion rate",
                    value:
                      item.videoRetention.current.rates.completion == null
                        ? "—"
                        : `${(item.videoRetention.current.rates.completion * 100).toFixed(1)}%`,
                  },
                ]}
              />
            </ReportPanel>
          ) : null}
        </div>
      ) : resource.data ? (
        <p className="report-empty">
          This ad is unavailable in the selected channel or account.
        </p>
      ) : null}
    </WorkspacePage>
  );
}
