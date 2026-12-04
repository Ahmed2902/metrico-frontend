"use client";
import { useBillingAccess } from "@/modules/billing/BillingAccess";
import Link from "next/link";
import { getPixelBehaviorOverview } from "@/modules/pixel/pixel.api";
import { StorefrontFunnel } from "@/shared/components/analytics/StorefrontFunnel";
import { useState } from "react";
import { updateRecommendationLifecycle } from "@/modules/intelligence/intelligence.api";
import { recommendationPresentation } from "@/modules/intelligence/recommendation-presentation";
import type { IntelligenceRecommendation } from "@/modules/intelligence/intelligence.types";
import { getOverviewDashboard } from "../overview.api";
import {
  getUnifiedAdvertisingOverview,
  getUnifiedDecisions,
  unifiedRangeKey,
} from "@/modules/analytics/analytics.api";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import {
  useMarketingScope,
  channelName,
} from "@/modules/ads/components/MarketingWorkspace";
import { currentAdvertisingProviderOptions } from "@/modules/ads/components/AdvertisingProviderScope";
import { useApiResource } from "@/shared/hooks/useApiResource";
import {
  WorkspacePage,
  MetricStrip,
  ReportPanel,
  ReportGrid,
} from "@/shared/components/merchant/Workspace";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { Delta } from "@/shared/components/analytics/Delta";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { AnalyticsPeriodSelect } from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { formatMoney, formatNumber } from "@/shared/lib/format";
export function OverviewScreen() {
  const { advertising } = useBillingAccess();
  const scope = useMarketingScope();
  const id = scope.store?.id;
  const key = unifiedRangeKey(scope.request);
  const dashboard = useApiResource(
    id
      ? `overview:${id}:${scope.period.range.from}:${scope.period.range.to}`
      : null,
    ({ fresh }) => getOverviewDashboard(id!, { ...scope.period.range, fresh }),
  );
  const paid = useApiResource(id && advertising ? `overview-paid:${id}:${key}` : null, () =>
    getUnifiedAdvertisingOverview(id!, scope.request),
  );
  const decisions = useApiResource(
    id && advertising ? `overview-actions:${id}:${key}` : null,
    () => getUnifiedDecisions(id!, scope.request),
  );
  const storefront = useApiResource(
    id && scope.store?.pixelInstallation?.status === "ACTIVE"
      ? `home-visits:${id}:${scope.period.range.from}:${scope.period.range.to}`
      : null,
    () => getPixelBehaviorOverview(id!, scope.period.range),
  );
  if (!scope.store) return null;
  const d = dashboard.data;
  const currency = scope.store.currencyCode;
  const c = d?.overview.commerce;
  const evidence =
    paid.data?.providerEvidence.filter(
      (row) => row.currency === (scope.request.currency ?? currency),
    ) ?? [];
  const supported =
    evidence.length > 0 &&
    evidence.every(
      (row) => row.current.evidenceAvailable && row.current.spend != null,
    );
  const spend = supported
    ? evidence.reduce((sum, row) => sum + row.current.spend!, 0)
    : null;
  const value =
    supported &&
    evidence.every((row) => row.current.providerConversionValue != null)
      ? evidence.reduce(
          (sum, row) => sum + row.current.providerConversionValue!,
          0,
        )
      : null;
  const roas =
    spend != null && spend > 0 && value != null ? value / spend : null;
  const money = (v: number | null | undefined) =>
    v == null ? "—" : formatMoney(v, currency);
  const performance = d?.sections.performance.data;
  const products = d?.sections.topProducts?.data ?? [];
  const actionCandidates =
    decisions.data?.recommendations ??
    d?.sections.intelligence.data?.recommendations ??
    [];
  const actions = [
    ...new Map(
      actionCandidates.map((a) => [
        a.occurrenceKey ?? `${a.ruleId}:${a.entityId}`,
        a,
      ]),
    ).values(),
  ].filter(
    (a) =>
      a.attributionPrecision !== "META_PROVIDER" &&
      (!a.evidence?.provider ||
        a.evidence.provider === scope.provider ||
        scope.provider === "ALL") &&
      !["DATA_QUALITY", "MAPPING_HEALTH", "ATTRIBUTION_HEALTH"].includes(
        a.category,
      ),
  );
  return (
    <WorkspacePage
      title="Your store at a glance"
      description="What changed, what sold, and what needs attention."
      actions={
        <>
          {advertising ? (
          <select
            aria-label="Overview channel"
            value={scope.provider}
            onChange={(e) => scope.update({ provider: e.target.value }, true)}
          >
            {currentAdvertisingProviderOptions().map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          ) : null}
          <AnalyticsPeriodSelect
            value={scope.period}
            timeZone={scope.timeZone}
            onChange={scope.changePeriod}
          />
        </>
      }
    >
      {dashboard.error ? (
        <StatePanel
          tone="error"
          title="Store performance could not be loaded."
          action={
            <button
              className="secondary-button"
              onClick={() => void dashboard.reload()}
            >
              Retry
            </button>
          }
        />
      ) : null}
      {c ? (
        <MetricStrip
          items={[
            {
              label: "Net order sales",
              value: money(c.current.netOrderValue),
              detail: <Delta compact value={c.change.netOrderValue} />,
            },
            {
              label: "Orders",
              value: formatNumber(c.current.orders),
              tone: "info",
              detail: <Delta compact value={c.change.orders} />,
            },
            ...(advertising ? [
            {
              label: `Ad spend (${scope.request.currency ?? currency})`,
              value:
                spend == null
                  ? "—"
                  : formatMoney(spend, scope.request.currency ?? currency),
              tone: "warning" as const,
            },
            { label: "Channel-reported ROAS", value: formatRatio(roas) },
            ] : []),
          ]}
        />
      ) : null}
      <ReportGrid className="report-grid-wide">
        <ReportPanel title="Net sales">
          {performance ? (
            <div className="report-body">
              <SimpleLineChart
                height={240}
                labels={performance.points.map((p) => p.date)}
                series={[
                  {
                    key: "sales",
                    label: "Net order sales",
                    values: performance.points.map(
                      (p) => p.commerce.netOrderValue,
                    ),
                    tone: "commerce",
                    format: money,
                  },
                ]}
              />
            </div>
          ) : (
            <p className="report-empty">
              {dashboard.loading
                ? "Loading sales…"
                : "No sales trend available."}
            </p>
          )}
        </ReportPanel>
        <ReportPanel title="What changed">
          <dl className="report-facts">
            <div>
              <dt>Net order sales</dt>
              <dd>
                <Delta value={c?.change.netOrderValue} />
              </dd>
            </div>
            <div>
              <dt>Orders</dt>
              <dd>
                <Delta value={c?.change.orders} />
              </dd>
            </div>
            <div>
              <dt>Average order value</dt>
              <dd>{money(c?.current.aov)}</dd>
            </div>
            <div>
              <dt>Refunds</dt>
              <dd>{money(c?.current.refunds)}</dd>
            </div>
            {paid.data?.providerEvidence
              .filter(
                (p) => p.currency === (scope.request.currency ?? currency),
              )
              .map((p) => (
                <div key={`${p.provider}:${p.currency}`}>
                  <dt>{channelName(p.provider)} ROAS</dt>
                  <dd>{formatRatio(p.current.providerRoas)}</dd>
                </div>
              ))}
          </dl>
          {paid.error ? (
            <p className="report-error">
              Advertising could not be loaded.{" "}
              <button onClick={() => void paid.reload()}>Retry</button>
            </p>
          ) : null}
        </ReportPanel>
      </ReportGrid>
      <ReportGrid>
        <ReportPanel title="Top products">
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Net sales</th>
                  <th>Units</th>
                </tr>
              </thead>
              <tbody>
                {products.slice(0, 5).map((p) => (
                  <tr key={p.product.id}>
                    <td>
                      <Link href={scope.href(`/app/products/${p.product.id}`)}>
                        <ProductIdentity
                          productId={p.product.id}
                          title={p.product.title}
                        />
                      </Link>
                    </td>
                    <td>{money(p.netRevenue)}</td>
                    <td>{formatNumber(p.netUnits)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!products.length ? (
              <p className="report-empty">
                {dashboard.loading
                  ? "Loading top products…"
                  : !d?.sections.topProducts?.available
                    ? "Top products could not be loaded."
                    : c?.current.orders
                      ? "No matched product sales in this period."
                      : "No product sales in this period."}
              </p>
            ) : null}
          </div>
        </ReportPanel>
        <ReportPanel title="What needs attention">
          <div className="report-pairs">
            {actions.slice(0, 5).map((action, i) => (
              <OverviewAction
                key={`${action.occurrenceKey ?? i}`}
                action={action}
                scope={scope}
                onSaved={decisions.reload}
              />
            ))}
            {!actions.length ? (
              <p className="report-empty">
                {decisions.loading
                  ? "Checking your store…"
                  : decisions.error
                    ? "Actions could not be loaded."
                    : "No actions to review for this period."}
              </p>
            ) : null}
          </div>
        </ReportPanel>
      </ReportGrid>
      {storefront.data ? (
        <StorefrontFunnel
          current={storefront.data.current}
          comparison={storefront.data.comparison}
        />
      ) : null}
    </WorkspacePage>
  );
}

function OverviewAction({
  action,
  scope,
  onSaved,
}: {
  action: IntelligenceRecommendation;
  scope: ReturnType<typeof useMarketingScope>;
  onSaved(): Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState(action.lifecycleState);
  const presentation = recommendationPresentation(
    action,
    scope.store?.currencyCode ?? "USD",
  );
  const canManage =
    scope.mode === "live" &&
    (scope.store?.role === "OWNER" || scope.store?.role === "ADMIN");
  async function review() {
    if (!scope.store || !canManage) return;
    setBusy(true);
    setError(null);
    try {
      const result = await updateRecommendationLifecycle(
        scope.store.id,
        action.occurrenceKey,
        state === "REVIEWED" ? "OPEN" : "REVIEWED",
      );
      setState(result.state);
      await onSaved();
    } catch {
      setError("Could not save your review. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="report-action">
      <div className="recommendation-heading">
        <strong>{presentation.title}</strong>
        <span className="recommendation-status" data-tone={presentation.tone}>
          {presentation.status}
        </span>
      </div>
      <p className="recommendation-entity">
        <span>{presentation.entityType}</span> {presentation.entityName}
      </p>
      {presentation.campaigns.length ? (
        <p className="recommendation-campaigns">
          Campaigns: {presentation.campaigns.join(" · ")}
        </p>
      ) : null}
      <p>{presentation.summary}</p>
      {presentation.facts.length ? (
        <dl className="recommendation-facts">
          {presentation.facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
              {f.previous ? <small>Previously {f.previous}</small> : null}
            </div>
          ))}
        </dl>
      ) : null}
      <small>{presentation.next}</small>
      {canManage ? (
        <div className="report-toolbar">
          <button
            className="secondary-button"
            disabled={busy}
            onClick={() => void review()}
          >
            {busy
              ? "Saving…"
              : state === "REVIEWED"
                ? "Mark as open"
                : "Mark reviewed"}
          </button>
        </div>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
    </article>
  );
}
