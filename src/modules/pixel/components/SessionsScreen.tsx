"use client";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { getPixelSessions } from "../pixel-journey.api";
import { getPixelBehaviorOverview } from "../pixel.api";
import type { PixelJourneySource } from "../pixel-journey.types";
import { trafficName, visitDuration } from "../merchant-pixel";
import {
  WorkspacePage,
  MetricStrip,
  ReportPanel,
  PaginationControls,
  useReportPeriod,
} from "@/shared/components/merchant/Workspace";
import { MerchantBars } from "@/shared/components/analytics/MerchantCharts";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDateTime, formatNumber } from "@/shared/lib/format";
export function SessionsScreen() {
  const { store } = useSession();
  const report = useReportPeriod(true);
  const [page, setPage] = useState(1);
  const [source, setSource] = useState("ALL");
  const [checkout, setCheckout] = useState("ALL");
  const [search, setSearch] = useState("");
  const installed = store?.pixelInstallation?.status === "ACTIVE";
  const sessions = useApiResource(
    store && installed
      ? `sessions:${store.id}:${report.key}:${page}:${source}:${checkout}`
      : null,
    () =>
      getPixelSessions(store!.id, {
        ...report.range,
        timeZone: store!.ianaTimezone,
        page,
        limit: 25,
        source: source === "ALL" ? undefined : (source as PixelJourneySource),
        checkoutCompleted:
          checkout === "ALL" ? undefined : checkout === "COMPLETED",
      }),
  );
  const summary = useApiResource(
    store && installed ? `visit-summary:${store.id}:${report.key}` : null,
    () => getPixelBehaviorOverview(store!.id, report.range),
  );
  if (!store) return null;
  const rows = (sessions.data?.items ?? []).filter((row) =>
    `${row.browserSessionId} ${row.touches.map((t) => trafficName(t.source)).join(" ")}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const total = sessions.data?.pagination.total ?? 0;
  const current = summary.data?.current;
  const query = new URLSearchParams({
    from: report.range.from ?? "",
    to: report.range.to ?? "",
  });
  return (
    <WorkspacePage
      title="Sessions"
      description="Visits, shopping activity and checkout progress."
      actions={report.control}
    >
      {!installed ? (
        <StatePanel
          title="Connect storefront tracking to see visits."
          action={
            <Link className="primary-button" href="/app/integrations">
              Set up tracking
            </Link>
          }
        />
      ) : (
        <>
          {current ? (
            <MetricStrip
              items={[
                { label: "Visits", value: formatNumber(current.sessions) },
                {
                  label: "Reached checkout",
                  value: formatNumber(current.checkoutStartSessions),
                  tone: "info",
                },
                {
                  label: "Linked purchases",
                  value: formatNumber(current.linkedPurchaseSessions),
                  tone: "warning",
                },
              ]}
            />
          ) : null}
          <ReportPanel title="Visitor activity">
            <div className="report-toolbar">
              <input
                type="search"
                aria-label="Search sessions on this page"
                placeholder="Search this page"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                aria-label="Traffic source"
                value={source}
                onChange={(e) => {
                  setSource(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">All sources</option>
                {["TIKTOK", "DIRECT", "REFERRER", "UTM", "UNKNOWN"].map((s) => (
                  <option key={s} value={s}>
                    {trafficName(s)}
                  </option>
                ))}
              </select>
              <select
                aria-label="Checkout progress"
                value={checkout}
                onChange={(e) => {
                  setCheckout(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">All visits</option>
                <option value="COMPLETED">Completed checkout</option>
                <option value="NOT_COMPLETED">No completed checkout</option>
              </select>
            </div>
            {sessions.error ? (
              <StatePanel
                tone="error"
                title="Sessions could not be loaded."
                action={
                  <button
                    className="secondary-button"
                    onClick={() => void sessions.reload()}
                  >
                    Retry
                  </button>
                }
              />
            ) : (
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>Source</th>
                      <th>Visit</th>
                      <th>Duration</th>
                      <th>Product views</th>
                      <th>Added to cart</th>
                      <th>Checkout</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <span
                            className="traffic-label"
                            data-source={
                              row.touches.at(-1)?.source ?? "UNKNOWN"
                            }
                          >
                            {trafficName(
                              row.touches.at(-1)?.source ?? "UNKNOWN",
                            )}
                          </span>
                        </td>
                        <td>
                          <Link
                            href={`/app/tracking/classic/sessions/${row.id}?${query}`}
                          >
                            {formatDateTime(row.startedAt)}
                          </Link>
                        </td>
                        <td>{visitDuration(row.startedAt, row.endedAt)}</td>
                        <td>{row.productViewCount}</td>
                        <td>{row.addToCartCount}</td>
                        <td>
                          <StatusBadge
                            status={
                              row.checkoutCompletedAt
                                ? "COMPLETED"
                                : row.checkoutStartedAt
                                  ? "REACHED CHECKOUT"
                                  : "NO CHECKOUT"
                            }
                            tone={
                              row.checkoutCompletedAt
                                ? "good"
                                : row.checkoutStartedAt
                                  ? "warn"
                                  : "neutral"
                            }
                          />
                        </td>
                        <td>
                          <Link
                            aria-label={`Open visit ${formatDateTime(row.startedAt)}`}
                            href={`/app/tracking/classic/sessions/${row.id}?${query}`}
                          >
                            →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!rows.length ? (
                  <p className="report-empty">
                    {sessions.loading
                      ? "Loading visits…"
                      : "No visits match these filters."}
                  </p>
                ) : null}
              </div>
            )}
            {sessions.data ? (
              <PaginationControls
                page={page}
                pages={Math.ceil(total / 25)}
                total={total}
                onChange={setPage}
                busy={sessions.loading}
              />
            ) : null}
          </ReportPanel>
          {rows.length ? (
            <MerchantBars
              title="Shopping actions in these visits"
              note="For the visits on this page"
              points={[
                {
                  label: "Viewed products",
                  value: rows.filter((r) => r.productViewCount > 0).length,
                },
                {
                  label: "Added to cart",
                  value: rows.filter((r) => r.addToCartCount > 0).length,
                },
                {
                  label: "Reached checkout",
                  value: rows.filter((r) => r.checkoutStartedAt).length,
                },
                {
                  label: "Completed checkout",
                  value: rows.filter((r) => r.checkoutCompletedAt).length,
                },
              ]}
            />
          ) : null}
        </>
      )}
    </WorkspacePage>
  );
}
