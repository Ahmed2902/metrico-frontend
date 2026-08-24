"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import type {
  IntelligenceDecision,
  IntelligenceRecommendation,
  IntelligenceResponse,
} from "@/modules/advertising/advertising.types";
import { MetricCard } from "@/shared/components/ui/MetricCard";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { useStoreResource } from "@/shared/hooks/useStoreResource";

function decisionTone(decision: IntelligenceDecision) {
  if (decision === "SCALE") return "good" as const;
  if (decision === "PAUSE") return "danger" as const;
  if (decision === "REDUCE" || decision === "TEST") return "warn" as const;
  if (decision === "HOLD") return "info" as const;
  return "neutral" as const;
}

function providerLabel(item: IntelligenceRecommendation) {
  if (!item.evidence.paid.providers.length) return "No paid provider evidence";
  return item.evidence.paid.providers
    .map((provider) => `${provider.provider === "META" ? "Meta" : "TikTok"}${provider.currency ? ` · ${provider.currency}` : ""}`)
    .join(" + ");
}

export function RecommendationsScreen() {
  const { store } = useSession();
  const intelligence = useStoreResource<IntelligenceResponse>(
    store ? "/intelligence/recommendations?lookbackDays=14&limit=50" : null,
  );

  if (!store) return null;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Decision layer · Shopify + paid demand"
        title="Recommendations"
        description="Stride turns mapped Shopify, Meta, and TikTok evidence into auditable actions. It never changes ad budgets automatically."
        actions={
          <>
            <button className="secondary-button" type="button" onClick={() => void intelligence.reload()}>Refresh decisions</button>
            <Link className="secondary-button" href="/app/integrations">Data sources</Link>
          </>
        }
      />

      {intelligence.loading ? (
        <StatePanel eyebrow="DECISION ENGINE" title="Reading current evidence…" description="Joining mapped paid delivery to Shopify demand, inventory, and restock timing." />
      ) : intelligence.error ? (
        <StatePanel tone="error" title="Recommendations could not be calculated." description={intelligence.error} action={<button className="secondary-button" onClick={() => void intelligence.reload()}>Retry</button>} />
      ) : intelligence.data ? (
        <>
          <section className="metric-card-grid">
            <MetricCard label="Scale" value={formatNumber(intelligence.data.counts.SCALE)} detail="Efficient demand with enough supply room" tone="good" />
            <MetricCard label="Reduce / pause" value={formatNumber(intelligence.data.counts.REDUCE + intelligence.data.counts.PAUSE)} detail="Demand pressure is unsafe or inefficient" tone="warn" />
            <MetricCard label="Hold / test" value={formatNumber(intelligence.data.counts.HOLD + intelligence.data.counts.TEST)} detail="Keep pressure steady or keep the experiment small" />
            <MetricCard label="Needs more data" value={formatNumber(intelligence.data.counts.MORE_DATA)} detail={`${formatNumber(intelligence.data.readiness.joinedProducts)} mapped products evaluated`} />
          </section>

          <section className="overview-health-row">
            <div><span>Engine</span><strong>{intelligence.data.engine.label}</strong><small>{intelligence.data.engine.id}</small></div>
            <div><span>Shopify</span><strong>{intelligence.data.readiness.connections.shopify ?? "Not connected"}</strong><small>Commerce + inventory truth</small></div>
            <div><span>Meta</span><strong>{intelligence.data.readiness.connections.meta ?? "Not connected"}</strong><small>Paid attribution when mapped</small></div>
            <div><span>TikTok</span><strong>{intelligence.data.readiness.connections.tiktok ?? "Not connected"}</strong><small>Paid attribution when mapped</small></div>
            <div><span>Automatic mutations</span><strong>{intelligence.data.engine.automaticMutations ? "On" : "Off"}</strong><small>Merchant stays in control</small></div>
          </section>

          {intelligence.data.recommendations.length ? (
            <section className="surface-card table-surface">
              <div className="surface-card-head">
                <div><span>Current decision queue</span><h2>Highest-priority merchant actions</h2></div>
                <span className="surface-meta">14-day evidence window</span>
              </div>
              <div className="table-wrap">
                <table className="premium-table">
                  <thead><tr><th>Decision</th><th>Product</th><th>Why</th><th>Supply</th><th>Paid evidence</th><th>Confidence</th><th /></tr></thead>
                  <tbody>{intelligence.data.recommendations.map((item) => {
                    const paid = item.evidence.paid;
                    const moneySummary = paid.currencyCompatible && paid.currency && paid.spend !== null
                      ? `${formatMoney(paid.spend, paid.currency)} spend · ${paid.roas == null ? "ROAS unavailable" : `${paid.roas.toFixed(2)}× ROAS`}`
                      : `${formatNumber(paid.impressions)} impressions · ${formatNumber(paid.conversions)} conversions`;
                    return (
                      <tr key={item.product.id}>
                        <td><StatusBadge status={item.decision} tone={decisionTone(item.decision)} /></td>
                        <td><div className="table-primary"><strong>{item.product.title}</strong><span>{item.headline}</span></div></td>
                        <td><div className="table-primary"><strong>{item.reasons[0] ?? "Evidence is inside the current safety range."}</strong><span>{item.evidence.mapping.merchantConfirmed ? "Merchant-confirmed mapping" : item.evidence.mapping.confidence == null ? "Mapping confidence unavailable" : `${Math.round(item.evidence.mapping.confidence * 100)}% mapping confidence`}</span></div></td>
                        <td><div className="table-primary"><strong>{item.evidence.inventory.tracked ? `${formatNumber(item.evidence.inventory.available)} available` : "Untracked"}</strong><span>{item.evidence.inventory.runwayDays == null ? "Runway unavailable" : `${item.evidence.inventory.runwayDays} days runway`} · {formatNumber(item.evidence.inventory.incoming)} incoming</span></div></td>
                        <td><div className="table-primary"><strong>{providerLabel(item)}</strong><span>{moneySummary}</span></div></td>
                        <td className="numeric-cell"><strong>{Math.round(item.confidence * 100)}%</strong></td>
                        <td><Link className="row-action" href={`/app/products/${item.product.id}`}>Inspect ↗</Link></td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
            </section>
          ) : (
            <StatePanel
              eyebrow="NO JOINED DECISIONS YET"
              title="Stride needs mapped paid-demand evidence before it can recommend budget moves."
              description="Shopify can be fully synced on its own. For ad decisions, connect Meta or TikTok, sync hierarchy and Insights, then resolve product mappings."
              action={<Link className="primary-button" href="/app/integrations">Finish provider setup</Link>}
            />
          )}

          <div className="recommendation-guardrail">
            <span>Safety rule</span>
            <strong>Different ad-account currencies are never added together.</strong>
            <p>When mapped providers use different currencies, Stride keeps their money metrics separate and lowers the recommendation to MORE DATA instead of manufacturing a blended ROAS.</p>
          </div>
        </>
      ) : null}
    </div>
  );
}
