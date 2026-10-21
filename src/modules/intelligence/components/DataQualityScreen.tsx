"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "@/modules/ads/components/AdvertisingProviderScope";
import { getUnifiedAdvertisingOverview, getUnifiedDataQuality, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import type { UnifiedQualityItem } from "@/modules/analytics/unified-analytics.types";
import { compactEvidenceGuidance, evidenceGuidance } from "@/modules/analytics/evidence-guidance";
import { PixelOperationalHealthPanel } from "@/modules/pixel/components/PixelOperationalHealthPanel";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodFromSearchParams,
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, titleCase } from "@/shared/lib/format";
import { dataQualityTone } from "../intelligence.selectors";

type RepairScope = {
  provider: string;
  accountId?: string;
  currency?: string;
  days?: number;
  from?: string;
  to?: string;
};

type RepairTarget = {
  href: string;
  label: string;
  scope: "NONE" | "DATE" | "PAID_MEDIA";
};

export function DataQualityScreen() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  const accountId = searchParams.get("accountId") ?? undefined;
  const currency = searchParams.get("currency")?.toUpperCase() || undefined;
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodFromSearchParams(searchParams, timeZone));
  const request = { ...period.range, provider, accountId, currency };
  const catalogRequest = { ...period.range, provider };
  const quality = useApiResource(
    storeId ? `unified-data-quality:${storeId}:${unifiedRangeKey(request)}` : null,
    ({ fresh }) => getUnifiedDataQuality(storeId!, request, { fresh }),
  );
  const scopeCatalog = useApiResource(
    storeId ? `unified-advertising:${storeId}:${unifiedRangeKey(catalogRequest)}` : null,
    () => getUnifiedAdvertisingOverview(storeId!, catalogRequest),
  );

  if (!store) return null;

  function replaceParams(params: URLSearchParams) {
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function changePeriod(next: AnalyticsPeriodSelection) {
    setPeriod(next);
    replaceParams(applyAnalyticsPeriodToParams(new URLSearchParams(searchParams.toString()), next));
  }

  function setScope(name: "accountId" | "currency", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(name, value);
    else params.delete(name);
    replaceParams(params);
  }

  const findings = quality.data?.items ?? [];
  // Fold duplicate account checks while preserving distinct provider and metric evidence.
  const groupedFindings = compactEvidenceGuidance(findings);
  const blocked = findings.filter((item) => item.status === "BLOCKED").length;
  const warnings = findings.filter((item) => item.status === "WARNING").length;
  const healthy = findings.filter((item) => item.status === "HEALTHY").length;
  const currencies = [...new Set(scopeCatalog.data?.providerEvidence.map((entry) => entry.currency).filter((value): value is string => Boolean(value)) ?? [])];

  return (
    <div className="feature-page data-quality-page commerce-table-page">
      <PageHeader
        eyebrow="System"
        title="Data quality"
        description="See exactly where provider connections, account scope, sync health, currencies, mappings, Shopify history, or Pixel operations limit what Metrico can calculate."
        actions={<><AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={quality.loading} onChange={changePeriod} /><Link className="secondary-button" href="/app/settings/data-quality/commerce">Commerce coverage</Link><button className="secondary-button" type="button" onClick={() => void quality.reload()}>Refresh checks</button></>}
      />
      <AdvertisingProviderScope provider={provider} />

      <section className="v3-home-summary" aria-label="Data quality scope">
        <div><span>Evidence scope</span><strong>{providerLabel(provider)}</strong><small>Missing evidence remains missing. Metrico never substitutes zero.</small></div>
        <div className="flex flex-wrap gap-2">
          <label className="v1-search"><span>Account</span><select aria-label="Data quality account" value={accountId ?? ""} onChange={(event) => setScope("accountId", event.target.value)}><option value="">All selected accounts</option>{(scopeCatalog.data?.accounts ?? []).map((account) => <option key={account.id} value={account.id}>{account.name} · {providerLabel(account.provider)}</option>)}</select></label>
          <label className="v1-search"><span>Currency</span><select aria-label="Data quality currency" value={currency ?? ""} onChange={(event) => setScope("currency", event.target.value)}><option value="">All currencies</option>{currencyOptions(currencies, currency).map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
        </div>
      </section>

      {quality.loading && !quality.data ? <StatePanel eyebrow="DATA QUALITY" title="Checking unified evidence health…" /> : null}
      {quality.error ? <StatePanel tone="error" title="Data-quality checks could not be loaded." description={quality.error} action={<button className="secondary-button" onClick={() => void quality.reload()}>Retry</button>} /> : null}

      {quality.data ? (
        <>
          <section className="v1-hierarchy-summary" aria-label="Data quality summary">
            <div><span>Blocked</span><strong>{formatNumber(blocked)}</strong><small>Dependent metrics or findings cannot be calculated</small></div>
            <div><span>Warnings</span><strong>{formatNumber(warnings)}</strong><small>Needs attention without inventing replacement data</small></div>
            <div><span>Healthy</span><strong>{formatNumber(healthy)}</strong><small>Checks currently passing for this scope</small></div>
            <div><span>Total checks</span><strong>{formatNumber(findings.length)}</strong><small>Backend-reported evidence checks</small></div>
          </section>

          {quality.data.evaluationBounds.truncated ? <StatePanel tone="warning" eyebrow="BOUNDED AUDIT" title="Entity-level quality inspection was truncated." description={`The backend intentionally audits at most ${formatNumber(quality.data.evaluationBounds.maxPerEntityType)} rows per entity type and reports this warning instead of implying exhaustive coverage.`} /> : null}

          <section className="v1-data-surface commerce-primary-table">
            <div className="v1-data-toolbar"><div><span>Truth boundaries</span><h2>Evidence checks</h2><p>{findings.length === groupedFindings.length ? "One row per reported evidence check." : `${findings.length} checks grouped into ${groupedFindings.length} distinct explanations.`}</p></div><StatusBadge status={blocked ? "BLOCKED" : warnings ? "ATTENTION" : "HEALTHY"} tone={blocked ? "danger" : warnings ? "warn" : "good"} /></div>
            {findings.length ? <div className="table-wrap">
              <table className="v1-analytics-table">
                <thead><tr><th>Status</th><th>Area</th><th>Check</th><th>What it means</th><th>Evidence</th><th>Next step</th></tr></thead>
                <tbody>
                  {groupedFindings.map(({ item: finding, count }, index) => (
                    <tr key={`${finding.code}:${finding.provider ?? "all"}:${finding.accountId ?? index}`}>
                      <td><StatusBadge status={finding.status} tone={dataQualityTone(finding.status)} /></td>
                      <td><div className="v1-table-primary"><strong>{titleCase(finding.surface)}</strong><span>{finding.provider ? providerLabel(finding.provider) : "Cross-source"}{count > 1 ? ` · ${count} accounts` : ""}</span></div></td>
                      <td><strong>{evidenceGuidance(finding).title}</strong></td>
                      <td>{evidenceGuidance(finding).explanation}</td>
                      <td>{metricSummary(finding.metrics)}</td>
                      <td><RepairAction finding={finding} scope={request} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div> : <StatePanel title="No data-quality findings were returned." description="For this selected scope, the backend did not report a blocking, warning, or explicit capability item." />}
          </section>

          <section className="v1-recommendation-principles">
            <div><span>Missing evidence</span><strong>Never zero-filled</strong><small>{quality.data.methodology.missingEvidence}</small></div>
            <div><span>Attribution</span><strong>Source-labelled</strong><small>{quality.data.methodology.attribution}</small></div>
            <div><span>Availability states</span><strong>Healthy / warning / blocked</strong><small>Merchant-facing checks describe whether data can be used, not an internal confidence score.</small></div>
            <div><span>Audit bound</span><strong>{formatNumber(quality.data.evaluationBounds.maxPerEntityType)}</strong><small>Rows per inspected entity type</small></div>
          </section>
        </>
      ) : null}

      <PixelOperationalHealthPanel />
    </div>
  );
}

function RepairAction({ finding, scope }: { finding: UnifiedQualityItem; scope: RepairScope }) {
  const target = repairTarget(finding.code);
  if (!target) return <span className="data-footnote compact">Review evidence</span>;
  const href = repairHref(target, finding, scope);
  return <Link className="row-action" href={href}>{target.label} →</Link>;
}

function repairTarget(code: string): RepairTarget | null {
  if (code.includes("PROVIDER") || code.includes("ACCOUNT") || code.includes("SYNC")) return { href: "/app/integrations", label: "Connections", scope: "NONE" };
  if (code.includes("PIXEL")) return { href: "/app/behavior", label: "Storefront", scope: "DATE" };
  if (code.includes("MAPPING") || code.includes("PMAX")) return { href: "/app/intelligence/product-ads", label: "Product × Ads", scope: "PAID_MEDIA" };
  if (code.includes("COMMERCE_HISTORY")) return { href: "/app/integrations", label: "Shopify sync", scope: "NONE" };
  if (code.includes("CURRENCY") || code.includes("PAID_MEDIA")) return { href: "/app/ads", label: "Marketing", scope: "PAID_MEDIA" };
  return null;
}

function repairHref(target: RepairTarget, finding: UnifiedQualityItem, scope: RepairScope) {
  if (target.scope === "NONE") return target.href;
  const params = new URLSearchParams();
  if (target.scope === "PAID_MEDIA") {
    params.set("provider", finding.provider ?? scope.provider);
    const scopedAccountId = finding.accountId ?? scope.accountId;
    if (scopedAccountId) params.set("accountId", scopedAccountId);
    if (scope.currency) params.set("currency", scope.currency);
  }
  if (scope.from && scope.to) {
    params.set("from", scope.from);
    params.set("to", scope.to);
  }
  if (scope.days != null) params.set("days", String(scope.days));
  const query = params.toString();
  return query ? `${target.href}?${query}` : target.href;
}

function metricSummary(metrics?: Record<string, unknown>) {
  if (!metrics || !Object.keys(metrics).length) return "—";
  return Object.entries(metrics)
    .slice(0, 6)
    .map(([key, value]) => {
      // Never display raw provider/account/customer identifiers in merchant tables.
      // Counts are useful; opaque UUIDs and external IDs are not.
      if (/ids?$/i.test(key)) {
        if (!Array.isArray(value)) return null;
        const label = key.replace(/Ids?$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
        return `${label} accounts: ${formatNumber(value.length)}`;
      }
      if (Array.isArray(value)) return `${titleCase(key)}: ${formatNumber(value.length)} items`;
      return `${titleCase(key)}: ${primitive(value)}`;
    })
    .filter((value): value is string => value !== null)
    .slice(0, 4)
    .join(" · ") || "—";
}

function primitive(value: unknown) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") return Number.isInteger(value) ? formatNumber(value) : value.toFixed(2);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.length ? value.join(", ") : "None";
  return "Available";
}

function providerLabel(provider: string) {
  if (provider === "ALL") return "All providers";
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}

function currencyOptions(values: string[], selected?: string) {
  return selected && !values.includes(selected) ? [selected, ...values] : values;
}
