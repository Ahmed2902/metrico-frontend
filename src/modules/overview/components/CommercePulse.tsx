"use client";

import Link from "next/link";
import type { CommerceSnapshot } from "@/modules/analytics/commerce-analysis.types";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useStoreResource } from "@/shared/hooks/useStoreResource";

export function CommercePulse() {
  const snapshot = useStoreResource<CommerceSnapshot>("/commerce/snapshot?days=7");
  const data = snapshot.data;
  const findings = data?.findings.filter((item) => !item.state || item.state === "OPEN").slice(0, 3) ?? [];
  return <ChartCard eyebrow="Automatic Shopify analysis" title="Sales, stock and refund checks" description="A separate seven-day commerce check. Advertising access is optional." action={<Link className="text-action" href="/app/intelligence/commerce">Review commerce findings →</Link>}>
    {snapshot.loading && !data ? <StatePanel role="status" title="Checking Shopify evidence…" /> : null}
    {snapshot.error ? <StatePanel tone="error" title="Commerce checks could not be loaded." description={snapshot.error} action={<button className="secondary-button" onClick={() => void snapshot.reload()}>Retry commerce checks</button>} /> : null}
    {data ? <>
      <p className="home-media-note">{data.window.from} — {data.window.to} · {data.currency} · {data.timezone}</p>
      {!data.readiness.complete ? <StatePanel tone="warning" title="Commerce checks are waiting for complete evidence." description={data.readiness.reason ?? undefined} action={<Link href="/app/settings/data-quality/commerce">Review commerce coverage →</Link>} /> : null}
      {findings.map((finding) => <div className="home-inline-notice" key={finding.key}><div><strong>{finding.title}</strong><p>{finding.summary}</p></div><Link className="text-action" href="/app/intelligence/commerce">Inspect evidence →</Link></div>)}
      {!findings.length && data.readiness.complete ? <StatePanel title="No open commerce finding crossed the current thresholds." description="This is a review of observed Shopify evidence, not a guarantee of future performance." /> : null}
    </> : null}
    <div className="page-header-actions"><Link className="text-action" href="/app/analytics/sales">Sales changes</Link><Link className="text-action" href="/app/analytics/refunds">Refunds</Link><Link className="text-action" href="/app/analytics/discounts">Discounts</Link><Link className="text-action" href="/app/intelligence/baskets">Bought together</Link><Link className="text-action" href="/app/reports/briefs">Weekly briefs</Link></div>
  </ChartCard>;
}
