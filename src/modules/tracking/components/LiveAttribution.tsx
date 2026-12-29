"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelChip, EmptyState, LoadingState } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getAttribution, type Attribution } from "../storefront.api";
import { StatGrid } from "./TrackingBits";
import { AttributionView } from "./TrackingViews";
import { liveAttribution } from "../tracking-views.model";
import { STATE_HELP, STATE_LABEL, count, flagText, money, orUnknown, percent, rateText } from "../storefront.model";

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
  if (!data) return <LoadingState />;
  const fp = data.firstParty, cur = data.currency;
  return (
    <div className="mx-stack" data-testid="attribution-live">
      <AttributionView m={liveAttribution(data)} />
      <section className="mx-stack" aria-label={fp.label} data-testid="first-party">
        <h3 className="mx-section-title" style={{ margin: 0 }}>{fp.label}</h3>
        <p className="mx-note" style={{ margin: 0 }}><strong>{flagText(fp.model.name)}.</strong> {fp.model.note}</p>
        <Card title="How many orders have evidence">
          <StatGrid label="How many orders have evidence" items={[
            { label: "Shopify orders", value: count(fp.orders) },
            { label: "With attribution evidence", value: count(fp.ordersWithEvidence), tone: "good" },
            { label: "Coverage", value: rateText(fp.coverage), testid: "attribution-coverage" },
          ]} />
        </Card>
        <Card title="What the evidence says">
          <ul className="mx-stat-grid" data-testid="attribution-states" aria-label="What the evidence says">
            {(Object.keys(STATE_LABEL) as (keyof typeof STATE_LABEL)[]).map((k) => (
              <li key={k} className="mx-stat" data-tone={fp.states[k] === 0 ? "muted" : undefined}>
                <span className="mx-stat-label">{STATE_LABEL[k]}</span>
                <strong className="mx-stat-value">{count(fp.states[k])}</strong>
                <span className="mx-stat-hint">{STATE_HELP[k]}</span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="mx-stack" aria-label={data.platformReported.label} data-testid="platform-reported">
        <h3 className="mx-section-title" style={{ margin: 0 }}>{data.platformReported.label}</h3>
        <p className="mx-note" style={{ margin: 0 }}>{data.platformReported.note}</p>
        {data.platformReported.channels.map((c) => {
          const pr = c.providerReported, fc = c.firstPartyCredited, [tone, text] = CRED[fc.state];
          const ch = CH[c.provider], said = [pr.purchases, pr.purchaseValue, pr.roas, pr.clicks, pr.impressions].some((v) => v !== null);
          return (
            <Card key={c.provider} title={<span className="mx-row">{ch ? <ChannelChip channel={ch}>{c.displayLabel}</ChannelChip> : c.displayLabel} {!c.connected ? <Badge tone="neutral">Not connected</Badge> : null}</span>}>
              <div className="mx-stack" data-testid={`platform-${c.provider}`}>
                <div>
                  <h4 style={{ margin: 0 }}>{pr.label}</h4>
                  <p className="mx-note" style={{ margin: 0 }}>{pr.note}</p>
                  {!said ? <p className="mx-note" style={{ margin: 0 }}>{c.connected ? "No figures from this platform in these dates." : "Connect it to see what it reports."}</p> : <StatGrid label={pr.label} items={[
                    { label: "Purchases", value: orUnknown(pr.purchases, count) },
                    { label: "Purchase value", value: orUnknown(pr.purchaseValue, (n) => money(n, cur)) },
                    { label: "ROAS", value: orUnknown(pr.roas, (n) => n.toFixed(2)) },
                    { label: "Clicks", value: orUnknown(pr.clicks, count) },
                    { label: "Impressions", value: orUnknown(pr.impressions, count) },
                    { label: "CTR", value: orUnknown(pr.ctr, percent) },
                    { label: "CPC", value: orUnknown(pr.cpc, (n) => money(n, cur)) },
                  ]} />}
                </div>
                {fc.state === "UNKNOWN" ? null : <div>
                  <h4 style={{ margin: 0 }}>{fc.label} <Badge tone={tone}>{text}</Badge></h4>
                  <StatGrid label={fc.label} items={[
                    { label: "Orders", value: orUnknown(fc.orders, (n) => (fc.state === "PARTIAL" ? `At least ${count(n)}` : count(n))) },
                    { label: "Revenue", value: orUnknown(fc.revenue, (n) => (fc.state === "PARTIAL" ? `At least ${money(n, cur)}` : money(n, cur))) },
                  ]} />
                </div>}
              </div>
            </Card>
          );
        })}
      </section>
      <ul className="mx-plain" aria-label="About these numbers">{data.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
    </div>
  );
}
