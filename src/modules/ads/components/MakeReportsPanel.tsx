"use client";
import Link from "next/link";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import "@/modules/analytics/analysis-panels.css";
import "@/modules/integrations/make-connection.css";

type Metrics = {
  spend: string | null;
  impressions: string | null;
  clicks: string | null;
  ctr: string | null;
  cpc: string | null;
  websitePurchases: string | null;
  websitePurchaseValue: string | null;
  websiteRoas: string | null;
};
type Level = "campaign" | "adset" | "ad";
type Report = {
  accountId: string | null;
  accounts: Array<{ accountId: string; currency: string | null }>;
  currency: string | null;
  window: { from: string; to: string; days: number };
  lastSyncAt: string | null;
  lastError: string | null;
  reportingEnabled: boolean;
  coverage: {
    accountDays: number;
    requestedDays: number;
    adObservations: number;
  };
  summary: Metrics;
  items: Array<{
    id: string;
    name: string;
    currency: string;
    campaignId: string;
    campaignName: string | null;
    adsetId: string;
    adsetName: string | null;
    daysObserved: number;
    metrics: Metrics;
  }>;
  pagination: { page: number; pageSize: number; total: number };
  series: Array<{ date: string; metrics: Metrics; reach: string | null }>;
  observations: Array<{ date: string; metrics: Record<string, unknown> }>;
  limitations: string[];
};
const routes: Record<Level, string> = {
  campaign: "campaigns",
  adset: "ad-sets",
  ad: "ads",
};
const titles: Record<Level, string> = {
  campaign: "Campaigns",
  adset: "Ad sets",
  ad: "Ads",
};
const number = (v: string | null | undefined) =>
  v === null || v === undefined
    ? "Not reported"
    : Number.isFinite(Number(v))
      ? Number(v).toLocaleString(undefined, { maximumFractionDigits: 4 })
      : v;

export function MakeReportsPanel({
  level = "campaign",
  entityId,
  overview = false,
}: {
  level?: Level;
  entityId?: string;
  overview?: boolean;
}) {
  const { store } = useSession();
  return (
    <Suspense fallback={<p>Loading Meta reports…</p>}>
      {
        <MakeMetaReport
          key={`${store?.id ?? "no-store"}:${level}:${entityId ?? "overview"}`}
          level={level}
          entityId={entityId}
          overview={overview}
        />
      }
    </Suspense>
  );
}
function MakeMetaReport({
  level,
  entityId,
  overview,
}: {
  level: Level;
  entityId?: string;
  overview: boolean;
}) {
  const search = useSearchParams();
  const router = useRouter(),
    pathname = usePathname();
  const [days, setDays] = useState(search.get("days") === "28" ? 28 : 7),
    [account, setAccount] = useState(
      /^(?:act_)?\d{1,30}$/.test(search.get("accountId") ?? "")
        ? search.get("accountId")!
        : "",
    ),
    [page, setPage] = useState(1);
  const source = search.get("source") === "windsor" ? "windsor" : "make";
  const provider = source === "windsor" ? "Windsor" : "Make";
  const params = new URLSearchParams({
    days: String(days),
    level,
    page: String(page),
  });
  if (account) params.set("accountId", account);
  if (entityId) params.set("entityId", entityId);
  const resource = useStoreResource<Report>(
    `/automation/${source}-meta/insights?${params}`,
  );
  const data = resource.data;
  function changeScope(nextDays: number, nextAccount: string) {
    setDays(nextDays);
    setAccount(nextAccount);
    setPage(1);
    const query = new URLSearchParams({ source, days: String(nextDays) });
    if (nextAccount) query.set("accountId", nextAccount);
    router.replace(`${pathname}?${query}`, { scroll: false });
  }
  const title = entityId
    ? (data?.items[0]?.name ?? `${titles[level]} detail`)
    : overview
      ? `Meta via ${provider}`
      : titles[level];
  const href = (kind: Level, id: string) =>
    `/app/ads/${routes[kind]}/${encodeURIComponent(id)}?source=${source}&days=${days}${data?.accountId ? `&accountId=${encodeURIComponent(data.accountId)}` : ""}`;
  return (
    <div className="feature-page analysis-page">
      <PageHeader
        eyebrow={`Marketing · Meta via ${provider}`}
        title={title}
        description={`Saved Meta reports via ${provider}, with Shopify commerce kept separate. Viewing saved reports makes no provider calls.`}
        actions={
          <>
            <Link className="secondary-button" href="/app/ads">
              Native connections
            </Link>
            <Link className="secondary-button" href="/app/integrations">
              Manage Meta connection
            </Link>
          </>
        }
      />
      <div className="filter-bar analysis-controls">
        <label>
          Reporting window
          <select
            value={days}
            onChange={(e) =>
              changeScope(
                Number(e.target.value),
                account || data?.accountId || "",
              )
            }
          >
            <option value={7}>7 days</option>
            <option value={28}>28 days</option>
          </select>
        </label>
        {data?.accounts.length ? (
          <label>
            Ad account
            <select
              value={account || data.accountId || ""}
              onChange={(e) => changeScope(days, e.target.value)}
            >
              {data.accounts.map((a) => (
                <option
                  key={`${a.accountId}:${a.currency}`}
                  value={a.accountId}
                >
                  {a.accountId} · {a.currency ?? "Not imported yet"}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button
          type="button"
          className="secondary-button"
          disabled={resource.loading}
          onClick={() => void resource.reload()}
        >
          Refresh saved reports
        </button>
      </div>
      {resource.loading && !data ? (
        <p role="status">Loading Meta reports…</p>
      ) : null}
      {resource.error ? <p role="alert">{resource.error}</p> : null}
      {data ? (
        <>
          <p className="analysis-note">
            {data.window.from} → {data.window.to} ·{" "}
            {data.currency ?? "Currency not reported"} ·{" "}
            {data.coverage.accountDays}/{data.coverage.requestedDays} account
            days observed · Last import:{" "}
            {data.lastSyncAt
              ? new Date(data.lastSyncAt).toLocaleString()
              : "None yet"}{" "}
            · Automatic reporting {data.reportingEnabled ? "on" : "paused"}
          </p>
          {data.lastError ? (
            <p role="status">Last import notice: {data.lastError}</p>
          ) : null}
          {!data.accountId ||
          (!data.coverage.accountDays && !data.coverage.adObservations) ? (
            <section className="commerce-empty">
              <h2>No imported Meta reports yet</h2>
              <p>
                Connect your own Meta account through {provider} and import
                insights. An account with no advertising activity can return no
                rows successfully.
              </p>
              <Link href="/app/integrations">Open connection setup →</Link>
            </section>
          ) : (
            <>
              <section
                className="v3-metric-grid"
                aria-label="Meta performance totals"
              >
                {(
                  [
                    ["Spend", data.summary.spend, data.currency ?? ""],
                    ["Impressions", data.summary.impressions, ""],
                    ["Clicks", data.summary.clicks, ""],
                    ["CTR", data.summary.ctr, "%"],
                    ["CPC", data.summary.cpc, data.currency ?? ""],
                    ["Website purchases", data.summary.websitePurchases, ""],
                    ["Website ROAS", data.summary.websiteRoas, "×"],
                  ] as const
                ).map(([label, value, unit]) => (
                  <article className="v3-metric-card" key={label}>
                    <h2>{label}</h2>
                    <strong>
                      {number(value)}
                      {value !== null && unit ? ` ${unit}` : ""}
                    </strong>
                    <p>
                      {entityId
                        ? "From this entity’s ad/day observations"
                        : "From account/day reports"}
                    </p>
                  </article>
                ))}
              </section>
              {!entityId ? (
                <section className="v3-chart-card analysis-card">
                  <div className="v3-chart-head">
                    <h2>{overview ? "Campaign performance" : titles[level]}</h2>
                    <span>{data.pagination.total} observed entities</span>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Spend</th>
                          <th>Impressions</th>
                          <th>Clicks</th>
                          <th>CTR</th>
                          <th>CPC</th>
                          <th>Observed days</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.items.map((item) => (
                          <tr key={item.id}>
                            <td>
                              <Link href={href(level, item.id)}>
                                {item.name}
                              </Link>
                              <small>{item.id}</small>
                              {level !== "campaign" && item.campaignName ? (
                                <small>{item.campaignName}</small>
                              ) : null}
                            </td>
                            <td>
                              {number(item.metrics.spend)} {item.currency}
                            </td>
                            <td>{number(item.metrics.impressions)}</td>
                            <td>{number(item.metrics.clicks)}</td>
                            <td>
                              {number(item.metrics.ctr)}
                              {item.metrics.ctr !== null ? "%" : ""}
                            </td>
                            <td>{number(item.metrics.cpc)}</td>
                            <td>{item.daysObserved}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!data.items.length ? (
                    <p>
                      No {titles[level].toLowerCase()} observations in this
                      window.
                    </p>
                  ) : null}
                  <div className="table-pagination">
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={page <= 1 || resource.loading}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </button>
                    <span>Page {page}</span>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={
                        page * data.pagination.pageSize >=
                          data.pagination.total || resource.loading
                      }
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </section>
              ) : (
                <section className="v3-chart-card analysis-card">
                  <h2>Entity context</h2>
                  <p>Meta ID: {entityId}</p>
                  {data.items[0]?.campaignName ? (
                    <p>
                      Campaign:{" "}
                      <Link href={href("campaign", data.items[0].campaignId)}>
                        {data.items[0].campaignName}
                      </Link>
                    </p>
                  ) : null}
                  {level === "ad" && data.items[0]?.adsetName ? (
                    <p>
                      Ad set:{" "}
                      <Link href={href("adset", data.items[0].adsetId)}>
                        {data.items[0].adsetName}
                      </Link>
                    </p>
                  ) : null}
                  <Link
                    href={`/app/ads/${routes[level]}?source=${source}&days=${days}${data?.accountId ? `&accountId=${encodeURIComponent(data.accountId)}` : ""}`}
                  >
                    Back to {titles[level].toLowerCase()} →
                  </Link>
                </section>
              )}
              <section className="v3-chart-card analysis-card">
                <h2>Daily performance</h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Meta report date</th>
                        <th>Spend</th>
                        <th>Impressions</th>
                        <th>Clicks</th>
                        <th>CTR</th>
                        {!entityId ? <th>Account reach that day</th> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {data.series.map((row) => (
                        <tr key={row.date}>
                          <td>{row.date}</td>
                          <td>
                            {number(row.metrics.spend)} {data.currency}
                          </td>
                          <td>{number(row.metrics.impressions)}</td>
                          <td>{number(row.metrics.clicks)}</td>
                          <td>
                            {number(row.metrics.ctr)}
                            {row.metrics.ctr !== null ? "%" : ""}
                          </td>
                          {!entityId ? <td>{number(row.reach)}</td> : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              {data.observations.length ? (
                <section className="v3-chart-card analysis-card">
                  <h2>Actions, video & quality</h2>
                  <p>
                    Native values for each report day. Missing metrics remain
                    unreported.
                  </p>
                  {data.observations.map((o) => (
                    <details key={o.date} className="make-native-observation">
                      <summary>{o.date}</summary>
                      <dl className="commerce-evidence">
                        {Object.entries(o.metrics)
                          .filter(
                            ([k]) =>
                              k.startsWith("video_") ||
                              k.includes("ranking") ||
                              [
                                "actions",
                                "action_values",
                                "conversions",
                                "conversion_values",
                                "website_purchase_roas",
                                "purchase_roas",
                              ].includes(k),
                          )
                          .map(([k, v]) => (
                            <div key={k}>
                              <dt>{k.replaceAll("_", " ")}</dt>
                              <dd>{nativeValue(v)}</dd>
                            </div>
                          ))}
                      </dl>
                    </details>
                  ))}
                </section>
              ) : null}
            </>
          )}
          <details className="v3-chart-card analysis-card">
            <summary>How to interpret these reports</summary>
            <ul>
              {data.limitations.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </details>
        </>
      ) : null}
    </div>
  );
}
function nativeValue(value: unknown): string {
  if (value === null || value === undefined) return "Not reported";
  if (Array.isArray(value))
    return value
      .map((v) =>
        v && typeof v === "object"
          ? `${String(v.action_type ?? "Value").replaceAll("_", " ")}: ${String(v.value ?? "Not reported")}`
          : String(v),
      )
      .join(" · ");
  return String(value);
}
