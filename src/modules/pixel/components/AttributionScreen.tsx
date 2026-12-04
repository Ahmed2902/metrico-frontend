"use client";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { getBillingState } from "@/modules/billing/billing.api";
import {
  getPixelAttributionSources,
  getPixelAttributionPaths,
} from "../pixel-attribution.api";
import { trafficName } from "../merchant-pixel";
import { isLaunchProviderVisible } from "@/modules/analytics/launch-advertising-policy";
import { activeAdChannels as marketingFeatures } from "@/shared/config/ad-channels";
import {
  WorkspacePage,
  MetricStrip,
  ReportPanel,
  ReportGrid,
  PaginationControls,
  useReportPeriod,
} from "@/shared/components/merchant/Workspace";
import {
  MerchantBars,
  MerchantDonut,
} from "@/shared/components/analytics/MerchantCharts";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber } from "@/shared/lib/format";
import { formatPercent } from "@/modules/analytics/analytics.formatters";
export function AttributionScreen() {
  const { store } = useSession();
  const report = useReportPeriod(true);
  const [page, setPage] = useState(1);
  const [pathPage, setPathPage] = useState(1);
  const [model, setModel] = useState("last");
  const id = store?.id;
  const installed = store?.pixelInstallation?.status === "ACTIVE";
  const sources = useApiResource(
    id && installed ? `attribution:${id}:${report.key}:${page}` : null,
    () => getPixelAttributionSources(id!, { ...report.range, page, limit: 50 }),
  );
  const billing = useApiResource(id ? `billing:${id}` : null, () =>
    getBillingState(id!),
  );
  const advanced = Boolean(
    billing.data?.accessActive && billing.data.entitlements.advancedAttribution,
  );
  const paths = useApiResource(
    id && installed && advanced
      ? `attribution-paths:${id}:${report.key}:${pathPage}`
      : null,
    () =>
      getPixelAttributionPaths(id!, {
        ...report.range,
        page: pathPage,
        limit: 10,
      }),
  );
  if (!store) return null;
  const rows = (sources.data?.items ?? []).filter((row) =>
    isLaunchProviderVisible(
      row.source ?? row.dimensionKey.replace(/^source:/, ""),
      marketingFeatures,
    ),
  );
  const tiktok = rows.find(
    (row) => (row.source ?? "").toUpperCase() === "TIKTOK",
  );
  const source = (row: (typeof rows)[number]) =>
    trafficName(row.source ?? row.dimensionKey.replace(/^source:/, ""));
  const purchases = (row: (typeof rows)[number]) =>
    model === "last"
      ? row.current.lastTouchPurchaseSessions
      : row.current.firstTouchPurchaseSessions;
  const modelName = model === "last" ? "Last-touch" : "First-touch";
  return (
    <WorkspacePage
      title="Where purchases come from"
      description="Compare traffic, purchases and the paths shoppers take."
      actions={
        <>
          {report.control}
          <select
            aria-label="Attribution model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
          >
            <option value="last">Last touch</option>
            <option value="first">First touch</option>
          </select>
        </>
      }
    >
      {!installed ? (
        <StatePanel
          title="Connect storefront tracking to see attribution."
          action={
            <Link className="primary-button" href="/app/integrations">
              Set up tracking
            </Link>
          }
        />
      ) : (
        <>
          {sources.error ? (
            <StatePanel
              tone="error"
              title="Attribution could not be loaded."
              action={
                <button
                  className="secondary-button"
                  onClick={() => void sources.reload()}
                >
                  Retry
                </button>
              }
            />
          ) : null}
          <MetricStrip
            items={[
              {
                label: "TikTok visits",
                value: tiktok
                  ? formatNumber(tiktok.current.touchedSessions)
                  : "—",
                tone: "info",
              },
              {
                label: `${modelName} purchases · shown sources`,
                value: sources.data
                  ? formatNumber(rows.reduce((n, r) => n + purchases(r), 0))
                  : "—",
              },
              {
                label: "TikTok linked purchases",
                value: tiktok
                  ? formatNumber(tiktok.current.linkedPurchaseSessions)
                  : "—",
                tone: "warning",
              },
              {
                label: "TikTok visit-to-purchase",
                value: tiktok
                  ? formatPercent(tiktok.current.touchToPurchaseRate)
                  : "—",
              },
            ]}
          />
          <ReportGrid>
            <MerchantBars
              title="Visits by source"
              note="A visit may include more than one source"
              points={rows.map((r) => ({
                label: source(r),
                value: r.current.touchedSessions,
              }))}
            />
            <MerchantDonut
              title={`${modelName} purchases`}
              note="Across the sources shown below"
              unit="purchases"
              points={rows.map((r) => ({
                label: source(r),
                value: purchases(r),
              }))}
            />
          </ReportGrid>
          <ReportPanel title="Source performance">
            <div className="report-table-wrap">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Visits</th>
                    <th>{modelName} purchases</th>
                    <th>Linked purchases</th>
                    <th>Assisted purchases</th>
                    <th>Visit-to-purchase</th>
                    <th>Average time to purchase</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.dimensionKey}>
                      <td>
                        <span
                          className="traffic-label"
                          data-source={r.source ?? "UNKNOWN"}
                        >
                          {source(r)}
                        </span>
                      </td>
                      <td>{formatNumber(r.current.touchedSessions)}</td>
                      <td>{formatNumber(purchases(r))}</td>
                      <td>{formatNumber(r.current.linkedPurchaseSessions)}</td>
                      <td>
                        {formatNumber(r.current.assistedPurchaseSessions)}
                      </td>
                      <td>{formatPercent(r.current.touchToPurchaseRate)}</td>
                      <td>{duration(r.current.averageJourneyToPurchaseMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length ? (
                <p className="report-empty">
                  {sources.loading
                    ? "Loading sources…"
                    : "No attributed visits in this period."}
                </p>
              ) : null}
            </div>
            {sources.data ? (
              <PaginationControls
                page={page}
                pages={Math.ceil(sources.data.pagination.total / 50)}
                total={sources.data.pagination.total}
                onChange={setPage}
              />
            ) : null}
          </ReportPanel>
          {advanced ? (
            <ReportPanel title="Paths to purchase">
              {paths.error ? (
                <p className="report-error">
                  Purchase paths could not be loaded.{" "}
                  <button onClick={() => void paths.reload()}>Retry</button>
                </p>
              ) : (
                <div className="purchase-paths">
                  {(paths.data?.items ?? [])
                    .filter((p) => p.current.linkedPurchaseSessions > 0)
                    .map((p) => (
                      <div key={p.path}>
                        <div>
                          {p.path.split(/\s*(?:→|>|\|)\s*/).map((part, i) => (
                            <span
                              key={`${part}:${i}`}
                              className="traffic-label"
                              data-source={part.toUpperCase()}
                            >
                              {trafficName(part.toUpperCase())}
                              {i <
                              p.path.split(/\s*(?:→|>|\|)\s*/).length - 1 ? (
                                <b aria-hidden="true"> → </b>
                              ) : null}
                            </span>
                          ))}
                          <span className="traffic-label">Purchase</span>
                        </div>
                        <strong>
                          {p.current.linkedPurchaseSessions} purchases
                        </strong>
                        <small>
                          {duration(p.current.averageJourneyToPurchaseMs)}
                        </small>
                      </div>
                    ))}
                  {!paths.data?.items.some(
                    (p) => p.current.linkedPurchaseSessions > 0,
                  ) ? (
                    <p className="report-empty">
                      {paths.loading
                        ? "Loading paths…"
                        : "No purchase paths in this period."}
                    </p>
                  ) : null}
                </div>
              )}
              {paths.data ? (
                <PaginationControls
                  page={pathPage}
                  pages={Math.ceil(paths.data.pagination.total / 10)}
                  total={paths.data.pagination.total}
                  onChange={setPathPage}
                />
              ) : null}
            </ReportPanel>
          ) : null}
        </>
      )}
    </WorkspacePage>
  );
}
function duration(ms: number | null) {
  if (ms == null) return "—";
  if (ms < 60000) return `${Math.round(ms / 1000)}s`;
  if (ms < 3600000) return `${Math.round(ms / 60000)}m`;
  return `${(ms / 3600000).toFixed(1)}h`;
}
