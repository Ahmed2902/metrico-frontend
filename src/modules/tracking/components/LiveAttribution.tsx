"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, BarList, Button, Card, ChannelChip, ChannelMark, DataTable, Donut, EmptyState, type Column } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getAttribution, type Attribution, type AttributionSource } from "../storefront.api";
import { STATE_HELP, STATE_LABEL, adChannel, count, money, orUnknown, pathText, percent, rateText } from "../storefront.model";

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
  const sourceCols: Column<AttributionSource>[] = [
    { key: "s", header: "Source", render: (r) => { const ch = adChannel(r); return ch ? <ChannelChip channel={ch}>{r.label}</ChannelChip> : r.label; } },
    { key: "o", header: "Orders", align: "end", render: (r) => count(r.orders) },
    { key: "r", header: "Revenue", align: "end", render: (r) => money(r.revenue, cur) },
    { key: "sh", header: "Share of orders", align: "end", render: (r) => rateText(r.share) },
  ];
  const SRC_COLORS = ["var(--mx-chart-1)", "var(--mx-chart-4)", "var(--mx-chart-2)", "var(--mx-chart-3)", "#98a2b3", "#c6ccd6"];
  const sourceColor = (r: AttributionSource, i: number) => { const ch = adChannel(r); return ch === "meta" ? "var(--mx-chart-1)" : ch === "tiktok" ? "var(--mx-chart-4)" : ch === "google" ? "var(--mx-chart-2)" : SRC_COLORS[(i + 3) % SRC_COLORS.length]!; };
  const totalOrders = fp.sources.reduce((n, r) => n + r.orders, 0);
  const compare = data.platformReported.channels.filter((c) => c.connected && c.providerReported.purchases != null && c.firstPartyCredited.orders != null);
  return (
    <div className="mx-stack" data-testid="attribution-live">
      {fp.sources.length || compare.length ? (
        <div className="mx-grid mx-grid-2" data-testid="attribution-overview">
          <Card title="Where orders come from">
            {fp.sources.length ? (
              <Donut
                ariaLabel={`Orders by first-party source: ${fp.sources.map((r) => `${r.label} ${r.orders}`).join(", ")}`}
                centerValue={count(totalOrders)}
                centerLabel="orders"
                size={150}
                thickness={19}
                segments={fp.sources.map((r, i) => ({ label: r.label, value: r.orders, color: sourceColor(r, i), display: count(r.orders) }))}
              />
            ) : <EmptyState title="No attributed orders yet" description="Orders appear here once the pixel has seen the visit that led to them." />}
          </Card>
          <Card title="Your orders vs the platforms">
            {compare.length ? (
              <BarList
                ariaLabel="First-party orders compared with platform-reported conversions"
                items={compare.flatMap((c) => {
                  const ch = CH[c.provider];
                  return [
                    { key: `${c.provider}-fp`, label: `${c.displayLabel}: your orders`, value: c.firstPartyCredited.orders ?? 0, display: count(c.firstPartyCredited.orders ?? 0), color: "var(--mx-chart-3)", leading: ch ? <ChannelMark channel={ch} size={22} /> : undefined },
                    { key: `${c.provider}-pl`, label: `${c.displayLabel}: platform-reported`, value: c.providerReported.purchases ?? 0, display: count(c.providerReported.purchases ?? 0), color: ch === "tiktok" ? "var(--mx-chart-4)" : ch === "google" ? "var(--mx-chart-2)" : "var(--mx-chart-1)" },
                  ];
                })}
              />
            ) : <p className="mx-note" style={{ margin: 0 }}>Connect an ad platform to compare its reported conversions with your own orders.</p>}
          </Card>
        </div>
      ) : null}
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
        <Card title="Orders by first-party source" padded={false}>
          {fp.sources.length ? <DataTable caption="Orders by first-party source" rows={fp.sources} rowKey={(r) => r.key} columns={sourceCols} /> : <EmptyState title="No attributed orders yet" description="Orders appear here once the pixel has seen the visit that led to them." />}
        </Card>
        {fp.sources.length ? (
          <Card title="Share of orders">
            <BarList ariaLabel="Share of orders by first-party source" max={1} items={fp.sources.map((r) => ({ key: r.key, label: r.label, value: r.share ?? 0, display: rateText(r.share), sub: `${count(r.orders)} orders`, color: "var(--mx-chart-3)" }))} />
          </Card>
        ) : null}
        <Card title="Paths to purchase" padded={fp.paths.state === "AVAILABLE" && fp.paths.items.length > 0 ? false : true}>
          {fp.paths.state === "PLAN_REQUIRED" ? (
            <div className="mx-stack" data-testid="paths-plan-required">
              <p style={{ margin: 0 }}><Badge tone="info">{fp.paths.requiredPlan} plan</Badge> Paths to purchase need the {fp.paths.requiredPlan} plan.</p>
              <p className="mx-note" style={{ margin: 0 }}>Your orders and sources above are not affected.</p>
              <Link className="mx-card-link" href="/app/settings">See plans</Link>
            </div>
          ) : fp.paths.items.length === 0 ? <EmptyState title="No paths yet" description="Paths appear once orders have more than one recorded visit." /> : (
            <DataTable caption="Paths to purchase" rows={fp.paths.items} rowKey={(r) => r.path} columns={[
              { key: "p", header: "Path", render: (r) => pathText(r.steps) },
              { key: "o", header: "Orders", align: "end", render: (r) => count(r.orders) },
              { key: "r", header: "Revenue", align: "end", render: (r) => money(r.revenue, cur) },
            ]} />
          )}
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
