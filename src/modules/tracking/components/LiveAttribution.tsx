"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelChip, EmptyState } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getAttribution, type Attribution } from "../storefront.api";
import { AttributionView } from "./TrackingViews";
import { liveAttribution } from "../tracking-views.model";
import { STATE_HELP, STATE_LABEL, count, money, orUnknown, percent, rateText } from "../storefront.model";

const CH = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google", GOOGLE: "google" } as Record<string, "meta" | "tiktok" | "google">;
const CRED = { KNOWN: ["success", "Known"], PARTIAL: ["warning", "At least"], UNKNOWN: ["neutral", "Unknown"] } as const;

/* First-party attribution: what Metrico's own storefront evidence credits, kept apart from what each ad platform reports about itself.
   The two are never added together and never compared as if one were wrong. */
export function LiveAttribution({ storeId }: { storeId: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<Attribution | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getAttribution(storeId, { from: filters.from, to: filters.to, pathLimit: 20 })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load attribution."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  if (error) return <EmptyState title="Could not load attribution" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!data) return <EmptyState title="Loading…" />;
  const fp = data.firstParty, cur = data.currency;
  return (
    <div className="mx-stack" data-testid="attribution-live">
      <AttributionView m={liveAttribution(data)} />
      <section className="mx-stack" aria-label={fp.label} data-testid="first-party">
        <h3 className="mx-section-title" style={{ margin: 0 }}>{fp.label}</h3>
        <p className="mx-note" style={{ margin: 0 }}><strong>{fp.model.name}.</strong> {fp.model.note}</p>
        <Card title="How many orders have evidence">
          <dl className="mx-finding-meta">
            <div><dt>Shopify orders</dt><dd>{count(fp.orders)}</dd></div>
            <div><dt>With attribution evidence</dt><dd>{count(fp.ordersWithEvidence)}</dd></div>
            <div><dt>Coverage</dt><dd data-testid="attribution-coverage">{rateText(fp.coverage)}</dd></div>
          </dl>
        </Card>
        <Card title="What the evidence says">
          <ul className="mx-plain" data-testid="attribution-states">
            {(Object.keys(STATE_LABEL) as (keyof typeof STATE_LABEL)[]).map((k) => (
              <li key={k}><strong>{STATE_LABEL[k]}: {count(fp.states[k])}</strong> <span className="mx-note">{STATE_HELP[k]}</span></li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="mx-stack" aria-label={data.platformReported.label} data-testid="platform-reported">
        <h3 className="mx-section-title" style={{ margin: 0 }}>{data.platformReported.label}</h3>
        <p className="mx-note" style={{ margin: 0 }}>{data.platformReported.note}</p>
        {data.platformReported.channels.map((c) => {
          const pr = c.providerReported, fc = c.firstPartyCredited, [tone, text] = CRED[fc.state];
          const ch = CH[c.provider];
          return (
            <Card key={c.provider} title={<span className="mx-row">{ch ? <ChannelChip channel={ch}>{c.displayLabel}</ChannelChip> : c.displayLabel} {!c.connected ? <Badge tone="neutral">Not connected</Badge> : null}</span>}>
              <div className="mx-stack" data-testid={`platform-${c.provider}`}>
                <div>
                  <h4 style={{ margin: 0 }}>{pr.label}</h4>
                  <p className="mx-note" style={{ margin: 0 }}>{pr.note}</p>
                  <dl className="mx-finding-meta">
                    <div><dt>Purchases</dt><dd>{orUnknown(pr.purchases, count)}</dd></div>
                    <div><dt>Purchase value</dt><dd>{orUnknown(pr.purchaseValue, (n) => money(n, cur))}</dd></div>
                    <div><dt>ROAS</dt><dd>{orUnknown(pr.roas, (n) => n.toFixed(2))}</dd></div>
                    <div><dt>Clicks</dt><dd>{orUnknown(pr.clicks, count)}</dd></div>
                    <div><dt>Impressions</dt><dd>{orUnknown(pr.impressions, count)}</dd></div>
                    <div><dt>CTR</dt><dd>{orUnknown(pr.ctr, percent)}</dd></div>
                    <div><dt>CPC</dt><dd>{orUnknown(pr.cpc, (n) => money(n, cur))}</dd></div>
                  </dl>
                </div>
                <div>
                  <h4 style={{ margin: 0 }}>{fc.label} <Badge tone={tone}>{text}</Badge></h4>
                  <dl className="mx-finding-meta">
                    <div><dt>Orders</dt><dd>{orUnknown(fc.orders, (n) => (fc.state === "PARTIAL" ? `At least ${count(n)}` : count(n)))}</dd></div>
                    <div><dt>Revenue</dt><dd>{orUnknown(fc.revenue, (n) => (fc.state === "PARTIAL" ? `At least ${money(n, cur)}` : money(n, cur)))}</dd></div>
                  </dl>
                </div>
              </div>
            </Card>
          );
        })}
      </section>
      <ul className="mx-plain" aria-label="About these numbers">{data.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
    </div>
  );
}
