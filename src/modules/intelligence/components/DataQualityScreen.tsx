"use client";

import Link from "next/link";
import { PixelOperationalHealthPanel } from "@/modules/pixel/components/PixelOperationalHealthPanel";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { getIntelligenceSnapshot } from "../intelligence.api";
import { dataQualityTone } from "../intelligence.selectors";

export function DataQualityScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const snapshot = useApiResource(
    storeId ? `data-quality:${storeId}` : null,
    ({ fresh }) => getIntelligenceSnapshot(storeId!, { fresh }),
  );

  if (!store) return null;

  const findings = snapshot.data?.dataQuality ?? [];
  const blocked = findings.filter((item) => item.status === "BLOCKED").length;
  const warnings = findings.filter((item) => item.status === "WARNING").length;
  const healthy = findings.filter((item) => item.status === "HEALTHY").length;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Settings · evidence health"
        title="Data Quality"
        description="Stride exposes the facts that limit a conclusion instead of hiding them: connection state, history coverage, freshness, mapping coverage, cost coverage, currencies, inventory trust, and first-party Pixel operations."
        actions={<><Link className="secondary-button" href="/app/integrations">Integrations</Link><button className="secondary-button" onClick={() => void snapshot.reload()}>Refresh checks</button></>}
      />

      {snapshot.loading ? <StatePanel eyebrow="DATA QUALITY" title="Checking evidence health…" /> : null}
      {snapshot.error ? <StatePanel tone="error" title="Data-quality checks could not be loaded." description={snapshot.error} action={<button className="secondary-button" onClick={() => void snapshot.reload()}>Retry</button>} /> : null}

      {snapshot.data ? (
        <>
          <section className="v1-hierarchy-summary">
            <div><span>Blocked</span><strong>{formatNumber(blocked)}</strong></div>
            <div><span>Warnings</span><strong>{formatNumber(warnings)}</strong></div>
            <div><span>Healthy</span><strong>{formatNumber(healthy)}</strong></div>
            <div><span>Evaluated</span><strong>{relativeTime(snapshot.data.evaluatedAt)}</strong><small>Current deterministic rules</small></div>
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar"><div><span>Truth boundaries</span><h2>Evidence checks</h2></div><StatusBadge status={blocked ? "BLOCKED" : warnings ? "ATTENTION" : "HEALTHY"} tone={blocked ? "danger" : warnings ? "warn" : "good"} /></div>
            <div className="table-wrap">
              <table className="v1-analytics-table">
                <thead><tr><th>Status</th><th>Surface</th><th>Check</th><th>Explanation</th><th>Metrics</th></tr></thead>
                <tbody>
                  {findings.map((finding) => (
                    <tr key={finding.code}>
                      <td><StatusBadge status={finding.status} tone={dataQualityTone(finding.status)} /></td>
                      <td>{titleCase(finding.surface)}</td>
                      <td><strong>{titleCase(finding.code)}</strong></td>
                      <td>{finding.message}</td>
                      <td>{metricSummary(finding.metrics)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="v1-recommendation-principles">
            <div><span>Shopify commerce</span><strong>{snapshot.data.evidence.shopifyCommerceUsable ? "Usable" : "Limited"}</strong><small>{formatNumber(snapshot.data.evidence.commerceRows)} commerce rows</small></div>
            <div><span>Meta evidence</span><strong>{formatNumber(snapshot.data.evidence.metaRows)} rows</strong><small>{formatNumber(snapshot.data.evidence.campaigns)} campaigns · {formatNumber(snapshot.data.evidence.creatives)} creatives</small></div>
            <div><span>Product mapping</span><strong>{percent(snapshot.data.evidence.mappingCoverage)}</strong><small>Exact mapped spend coverage</small></div>
            <div><span>Unit cost</span><strong>{percent(snapshot.data.evidence.costCoverage)}</strong><small>Contribution conclusions depend on coverage</small></div>
          </section>
        </>
      ) : null}

      <PixelOperationalHealthPanel />
    </div>
  );
}

function metricSummary(metrics?: Record<string, unknown>) {
  if (!metrics || !Object.keys(metrics).length) return "—";
  return Object.entries(metrics)
    .slice(0, 4)
    .map(([key, value]) => `${titleCase(key)}: ${primitive(value)}`)
    .join(" · ");
}

function primitive(value: unknown) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") return Number.isInteger(value) ? formatNumber(value) : value.toFixed(2);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return value;
  return "Available";
}

function percent(value: number) {
  return `${(value * 100).toFixed(0)}%`;
}
