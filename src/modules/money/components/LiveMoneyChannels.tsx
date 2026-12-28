"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelMark, EmptyState, KpiTile, StackedBar, LoadingState } from "@/shared/design-system";
import { CH_COLOR } from "@/modules/tracking/tracking-views.model";
import { getMoneyStatement, type MoneyResponse } from "@/modules/business-performance/money-statement.api";
import { useDemoShown } from "@/shared/design-system/demo-shown";
import { getSyncHealth, type SyncHealth } from "@/modules/business-performance/business-performance.api";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { CHANNELS, CHANNEL_NAME, STATE_LABEL, amountText, channelAmount, channelRows, totalAmount, type ChannelAmount, type PlatformState } from "../ad-channels.model";

/* Ad spend by channel next to revenue, with one status row per platform (Connected, Not connected, Stale, Partial, Unsupported, Unknown).
   Spend and freshness come from the server. A platform that is not connected is Not connected, never 0. No return on ad spend is shown here. */

const MARK = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;
const TONE: Record<PlatformState, "success" | "neutral" | "warning" | "danger" | "info"> = { CONNECTED: "success", NOT_CONNECTED: "neutral", STALE: "warning", PARTIAL: "warning", UNSUPPORTED: "info", UNKNOWN: "neutral" };

function Amount({ amount, currency }: { amount: ChannelAmount; currency: string }) {
  return <span data-value-state={amount.kind === "number" ? (amount.atLeast ? "partial" : "known") : amount.kind}>{amountText(amount, currency)}</span>;
}

export function LiveMoneyChannels({ storeId }: { storeId: string }) {
  const demo = useDemoShown();
  const { filters } = useSharedFilters();
  const groupBy = filters.days <= 14 ? "day" : filters.days <= 92 ? "week" : "month";
  const [res, setRes] = useState<MoneyResponse | null>(null);
  const [health, setHealth] = useState<SyncHealth | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setRes(null); setHealth(undefined); setError(null);
    getMoneyStatement(storeId, { from: filters.from, to: filters.to, groupBy, compare: false })
      .then((r) => { if (!cancelled) setRes(r); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load ad spend."); });
    // Unreadable sync health does not hide the spend: every platform just reads Unknown.
    // The demo store has no connections, so there is nothing to ask about them.
    if (demo) setHealth(null);
    else getSyncHealth(storeId).then((h) => { if (!cancelled) setHealth(h); }).catch(() => { if (!cancelled) setHealth(null); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, groupBy, attempt, demo]);

  if (error) return <Card title="Ad spend by channel"><EmptyState title="Could not load ad spend" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /></Card>;
  if (!res || health === undefined) return <Card title="Ad spend by channel"><LoadingState lines={2} compact /></Card>;

  const cur = res.currency, delivered = res.revenueBasis?.applied === "DELIVERED";
  const rows = channelRows(res.total, health, res.dataQuality);
  const allOff = rows.every((r) => r.status.state === "NOT_CONNECTED");
  const total = totalAmount(res.total);
  const known = rows.filter((r) => r.amount.kind === "number");
  const knownTotal = known.reduce((n, r) => n + (r.amount.kind === "number" ? r.amount.value : 0), 0);
  const segments = known.filter((r) => r.amount.kind === "number" && r.amount.value > 0).map((r) => ({ label: r.name, value: (r.amount as { value: number }).value, color: CH_COLOR[MARK[r.provider]] ?? "var(--mx-chart-1)", display: amountText(r.amount, cur) }));
  const label = (from: string, to: string) => (groupBy === "day" ? from : groupBy === "week" ? `Week of ${from}` : groupBy === "month" ? from.slice(0, 7) : `${from} to ${to}`);

  return (
    <div data-testid="money-channels"><Card title="Ad spend by channel" padded={false}>
      <div className="mx-stack" style={{ padding: "var(--mx-space-4)" }}>
        <div className="mx-grid">
          <KpiTile label="Ad spend" state={allOff ? { kind: "unknown" } : total.kind === "number" ? { kind: "number", value: total.value } : { kind: "unknown" }} format={() => amountText(total, cur)} hint={allOff ? "No ad channel is connected" : total.kind === "number" && total.atLeast ? "Some channels are not fully known" : "Added from the channels below"} />
        </div>
        {segments.length >= 1 && knownTotal > 0 ? (
          <StackedBar ariaLabel={`Ad spend by channel: ${segments.map((x) => `${x.label} ${x.display}`).join(", ")}`} segments={segments} />
        ) : null}
        <ul className="mx-channel-cards" aria-label="Status of each ad platform" data-testid="platform-status" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "var(--mx-space-3)", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))" }}>
          {rows.map((r) => {
            const share = r.amount.kind === "number" && knownTotal > 0 ? r.amount.value / knownTotal : null;
            return (
              <li key={r.provider} data-provider={r.provider} data-state={r.status.state} className="mx-ai-card" style={{ display: "grid", gap: "var(--mx-space-2)", alignContent: "start" }}>
                <div className="mx-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                  <span className="mx-pcell"><ChannelMark channel={MARK[r.provider]} size={28} /><strong>{r.name}</strong></span>
                  {demo ? null : <Badge tone={TONE[r.status.state]}>{STATE_LABEL[r.status.state]}</Badge>}
                </div>
                <div style={{ fontSize: "var(--mx-text-xl, 24px)", fontWeight: 600 }} data-testid={`channel-amount-${r.provider}`}><Amount amount={r.amount} currency={cur} /></div>
                {share !== null ? (
                  <div aria-label={`${Math.round(share * 100)}% of ad spend`} role="img" style={{ blockSize: 6, borderRadius: 3, background: "color-mix(in srgb, var(--mx-text, #000) 10%, transparent)" }}>
                    <div style={{ inlineSize: `${Math.max(2, Math.round(share * 100))}%`, blockSize: "100%", borderRadius: 3, background: CH_COLOR[MARK[r.provider]] ?? "var(--mx-chart-1)" }} />
                  </div>
                ) : null}
                {share !== null ? <span className="mx-note">{Math.round(share * 100)}% of ad spend</span> : null}
                {demo ? null : <span className="mx-note">{r.status.detail}{r.status.state === "NOT_CONNECTED" ? <> <Link className="mx-card-link" href="/app/integrations">Open Integrations</Link></> : null}</span>}
                {r.limit ? <span className="mx-note">{r.limit}</span> : null}
                {r.notes.map((n) => <span key={n} className="mx-note">{n}</span>)}
              </li>
            );
          })}
        </ul>
        <p className="mx-note" style={{ margin: 0 }}>Spend is in {cur}. An ad account in another currency is left out and counted as Unknown; nothing is converted or added across currencies. Ad platforms report their own results, which are not shown here.</p>
      </div>
      <div className="mx-table-wrap">
        <table className="mx-table mx-table-numeric" data-testid="channel-periods">
          <caption className="mx-table-caption">Ad spend by channel next to {delivered ? "net revenue of delivered orders" : "assumed net revenue"}</caption>
          <thead><tr><th scope="col">Period</th><th scope="col" data-align="end">Net revenue ({delivered ? "delivered" : "assumed"})</th>{CHANNELS.map((c) => <th key={c} scope="col" data-align="end">{CHANNEL_NAME[c]}</th>)}<th scope="col" data-align="end">Total ad spend</th></tr></thead>
          <tbody>
            {res.buckets.map((b) => {
              const rev = b.statement.revenue.netRevenue;
              const revAmount: ChannelAmount = rev.state === "KNOWN" && rev.amount !== null ? { kind: "number", value: rev.amount, atLeast: false } : rev.knownAmount > 0 ? { kind: "number", value: rev.knownAmount, atLeast: true } : { kind: "unknown" };
              return (
                <tr key={b.from} data-period={b.from}>
                  <th scope="row">{label(b.from, b.to)}</th>
                  <td data-align="end"><Amount amount={revAmount} currency={cur} /></td>
                  {rows.map((r) => <td key={r.provider} data-align="end" data-provider={r.provider}><Amount amount={channelAmount(r.status.state, b.statement.adSpend.byChannel[r.provider])} currency={cur} /></td>)}
                  <td data-align="end"><Amount amount={allOff ? { kind: "not-connected" } : totalAmount(b.statement)} currency={cur} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card></div>
  );
}
