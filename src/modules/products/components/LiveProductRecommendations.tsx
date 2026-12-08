"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/shared/design-system";
import { getFindingsFeed, type FindingItem } from "@/modules/advisor/advisor-feed.api";
import { SEVERITY_TONE, findingLinks } from "@/modules/advisor/advisor-feed.model";

/* Product recommendations are the Advisor's own product findings, nothing else: the same list, from the same run. Each one opens that finding in the Advisor.
   A recommendation the Advisor does not have is not shown here. */
export function LiveProductRecommendations({ storeId, link }: { storeId: string; link: (href: string) => string }) {
  const [items, setItems] = useState<FindingItem[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    getFindingsFeed(storeId, { area: "PRODUCTS", status: "OPEN", pageSize: 50 })
      .then((f) => { setItems(f.items.filter((i): i is FindingItem => i.kind === "FINDING")); setChecking(f.generation !== undefined && f.generation.lastSucceededAt === null); })
      .catch((e: unknown) => { setItems(null); setError(e instanceof Error ? e.message : "Could not load the recommendations."); });
  }, [storeId]);
  useEffect(() => { load(); }, [load]);

  if (error) return <EmptyState title="Could not load product recommendations" description={error} action={<Button onClick={load}>Try again</Button>} />;
  if (!items) return <EmptyState title="Loading…" />;
  if (items.length === 0) return checking
    ? <EmptyState title="Checking your store" description="Metrico is reading your store for the first time. Product recommendations appear here, and in the Advisor, when it finishes." />
    : <EmptyState title="No product recommendations" description="Product findings from the Advisor appear here. Nothing needs attention right now." />;
  return (
    <Card title="Product findings from the Advisor" actions={<Link className="mx-card-link" href={link("/app/advisor")}>Open Advisor</Link>} padded={false}>
      <ul className="mx-finding-list" data-testid="product-recommendations">
        {items.map((f) => (
          <li key={f.id} data-finding={f.id}>
            <div className="mx-finding-head"><Badge tone={SEVERITY_TONE[f.severity]}>{f.severity.toLowerCase()}</Badge><strong>{f.title}</strong></div>
            <p>{f.why}</p>
            <p className="mx-finding-next"><strong>Next check:</strong> {f.nextCheck}</p>
            <div className="mx-row">
              <Link className="mx-card-link" href={link(`/app/advisor?finding=${encodeURIComponent(f.id)}`)}>View evidence in the Advisor</Link>
              {findingLinks(f).map((l) => <Link key={l.href} className="mx-card-link" href={link(l.href)}>{l.label}</Link>)}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
