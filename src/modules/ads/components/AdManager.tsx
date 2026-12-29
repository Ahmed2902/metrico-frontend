"use client";

import { useMemo, useState } from "react";
import { guardMoney } from "@/shared/lib/money-access";
import { Badge, Button, Card, ChannelMark, EmptyState, Sparkline } from "@/shared/design-system";
import { AdDetailDrawer } from "./AdDetailDrawer";
import { COLUMN_SETS, inCurrency, rowCurrency, type AdRow, type AdStatus, type ColumnSetId } from "../ad-manager.model";
import { verdictKey, type CampaignVerdict } from "../useCampaignVerdicts";
import type { Verdict } from "@/modules/home/verdicts.model";
import "./ad-manager.css";

const PLATFORM = { meta: "Meta", tiktok: "TikTok", google: "Google Ads" } as const;
export type PlatformKey = keyof typeof PLATFORM;
export const PAGE = 10;
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const pct = (n: number) => `${Number(n.toFixed(1))}%`;
const dash = <span className="mx-unknown" data-value-state="unknown" aria-label="Not reported">—</span>;
const VERDICT: Record<Verdict, { text: string; tone: "success" | "danger" | "neutral" | "warning" | "info" }> = {
  SCALE: { text: "Scale", tone: "success" }, CUT: { text: "Cut", tone: "danger" }, KEEP: { text: "Keep", tone: "neutral" }, LEARNING: { text: "Still learning", tone: "info" }, NEEDS_TARGET: { text: "Needs a target", tone: "warning" }, UNKNOWN: { text: "Unknown", tone: "neutral" },
};
const roasTone = (n: number) => (n >= 3 ? "good" : n >= 2 ? "mid" : "bad");

export type ManagerState = { level: "campaigns" | "ads"; set: ColumnSetId; query: string; platform: "all" | PlatformKey; status: "all" | AdStatus; spending: "all" | "spending" | "none"; profit: boolean; page: number };
export type ManagerCounts = { level: { campaigns: number | null; ads: number | null }; platform: Record<string, number>; status: Record<string, number>; spend: Record<string, number> };

/* The ad manager table: campaigns or ads for every connected platform. Read only: nothing here pauses, moves budget or edits an ad on the platform, it only shows what each
   platform reports. A column the platform does not report is a dash, never 0. The rows, counts and totals come from the wrapper (the demo store here, the server for real data). */
export function AdManagerView({ currency, state, onChange, rows, total, counts, totals, loading, error, onRetry, onOpen, note, verdicts, extra }: {
  currency: string; state: ManagerState; onChange: (patch: Partial<ManagerState>) => void; rows: AdRow[]; total: number; counts: ManagerCounts;
  /** Totals row cells by column key; a missing key is left blank. */
  totals: Record<string, React.ReactNode>; loading?: boolean; error?: string | null; onRetry?: () => void; onOpen?: (row: AdRow) => void; note?: React.ReactNode; /** More about a row, inside its drawer. */ extra?: (row: AdRow) => React.ReactNode;
  /** The server's verdict per campaign. The column shows only when it has one for a campaign in the table. */ verdicts?: Map<string, CampaignVerdict> | null;
}) {
  const cell = (v: number | string | null | undefined, f: (n: number) => string) => (v === null || v === undefined ? dash : typeof v === "string" ? v : f(v));
  // Each row in its own account's currency; `currency` is only for rows that carry none (the sample store).
  const money = (r: AdRow) => guardMoney((n: number) => inCurrency(n, rowCurrency(r, currency)));
  const money2 = (r: AdRow) => guardMoney((n: number) => inCurrency(n, rowCurrency(r, currency), 2));
  const { level, set, query, platform, status, spending, page } = state;
  const [openAd, setOpenAd] = useState<AdRow | null>(null);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const current = Math.min(page, pages - 1);
  const label = level === "campaigns" ? "campaigns" : "ads";
  const defs: Record<string, { header: string; render: (r: AdRow) => React.ReactNode }> = {
    budget: { header: "Budget", render: (r) => cell(r.budget, money(r)) },
    spend: { header: "Spend", render: (r) => money(r)(r.spend) },
    roas: { header: "ROAS", render: (r) => (r.roas === null ? dash : <span className="mx-adm-roas" data-tone={roasTone(r.roas)}>{r.roas.toFixed(2)}×</span>) },
    costPerAddToCart: { header: "Cost per add to cart", render: (r) => cell(r.costPerAddToCart, money2(r)) },
    costPerPurchase: { header: "Cost per purchase", render: (r) => cell(r.costPerPurchase, money2(r)) },
    revenue: { header: "Revenue", render: (r) => cell(r.revenue, money(r)) },
    budgetUsedPct: { header: "Budget used", render: (r) => cell(r.budgetUsedPct, pct) },
    results: { header: "Results", render: (r) => cell(r.results, n0) },
    costPerResult: { header: "Cost per result", render: (r) => cell(r.costPerResult, money2(r)) },
    ctr: { header: "CTR (link)", render: (r) => cell(r.ctr, pct) },
    lpvRate: { header: "LPV rate", render: (r) => cell(r.lpvRate, pct) },
    atcRate: { header: "ATC rate", render: (r) => cell(r.atcRate, pct) },
    cvrOfLpv: { header: "CVR (of LPV)", render: (r) => cell(r.cvrOfLpv, pct) },
    frequency: { header: "Frequency", render: (r) => cell(r.frequency, (n) => n.toFixed(2)) },
    salesAfterSpend: { header: "Sales after ad spend", render: (r) => cell(r.salesAfterSpend, money(r)) },
    impressions: { header: "Impressions", render: (r) => cell(r.impressions, n0) },
    reach: { header: "Reach", render: (r) => cell(r.reach, n0) },
    cpm: { header: "CPM", render: (r) => cell(r.cpm, money2(r)) },
    daysLive: { header: "Days live", render: (r) => n0(r.daysLive) },
    objective: { header: "Objective", render: (r) => r.objective || dash },
  };
  const setKeys = (COLUMN_SETS.find((x) => x.id === set) ?? COLUMN_SETS[0]).keys as readonly string[];
  // Sales after ad spend sits next to revenue; a column the platform sent no figure for at all is left out.
  const withProfit = setKeys.flatMap((k) => (k === "revenue" ? ["revenue", "salesAfterSpend"] : [k]));
  const keys = withProfit.filter((k, i) => withProfit.indexOf(k) === i && !(k === "salesAfterSpend" && rows.length > 0 && rows.every((r) => r.salesAfterSpend === null)));
  const columns: { key: string; header: string; align: "start" | "end"; render: (r: AdRow) => React.ReactNode }[] = [
    { key: "name", header: level === "campaigns" ? "Campaign" : "Ad", align: "start", render: (r) => (
      <span className="mx-adm-name"><span className="mx-adm-dot" data-status={r.status} title={r.status === "ACTIVE" ? "Active" : "Paused"} aria-label={r.status === "ACTIVE" ? "Active" : "Paused"} /><ChannelMark channel={r.channel} size={20} />
        <button type="button" className="mx-link-button" onClick={() => { setOpenAd(r); onOpen?.(r); }} title={r.name} aria-label={`Open ${r.name}`}><strong>{r.name}</strong></button></span>
    ) },
    { key: "trend", header: "Daily spend", align: "start", render: (r) => (r.daily.length > 1 ? <span className="mx-dots-trend"><Sparkline values={r.daily} height={24} /></span> : dash) },
    ...(level === "campaigns" && verdicts && rows.some((r) => verdicts.has(verdictKey(r.channel, r.name))) ? [{ key: "verdict", header: "What to do", align: "start" as const, render: (r: AdRow) => { const v = verdicts.get(verdictKey(r.channel, r.name)); const m = v ? VERDICT[v.verdict] ?? VERDICT.UNKNOWN : null; return m ? <span title={v!.rule ?? undefined}><Badge tone={m.tone}>{m.text}</Badge></span> : dash; } }] : []),
    ...keys.map((k) => ({ key: k, header: defs[k]!.header, align: (k === "objective" ? "start" : "end") as "start" | "end", render: defs[k]!.render })),
  ];
  const Chip = ({ active, onClick, children, n }: { active: boolean; onClick: () => void; children: React.ReactNode; n: number | undefined }) => <button type="button" aria-pressed={active} onClick={onClick}>{children}{n === undefined ? null : <small>{n}</small>}</button>;
  return (
    <Card>
      <div data-testid="ad-manager">
        <div className="mx-adm-head">
          <div><h3>Ad manager</h3><p className="mx-note" style={{ margin: 0 }}>What each platform reports for your campaigns and ads. Read only: nothing here changes an ad on the platform.</p></div>
        </div>
        <div className="mx-adm-bar">
          <div className="mx-adm-sets" role="group" aria-label="Level">
            <button type="button" aria-pressed={level === "campaigns"} onClick={() => onChange({ level: "campaigns", page: 0 })}>Campaigns{counts.level.campaigns === null ? null : <small>{counts.level.campaigns}</small>}</button>
            <button type="button" aria-pressed={level === "ads"} onClick={() => onChange({ level: "ads", page: 0 })}>Ads{counts.level.ads === null ? null : <small>{counts.level.ads}</small>}</button>
          </div>
          <div className="mx-adm-sets" role="group" aria-label="Columns shown" style={{ marginInlineStart: "auto" }}>
            {COLUMN_SETS.map((x) => <button key={x.id} type="button" aria-pressed={set === x.id} onClick={() => onChange({ set: x.id })}>{x.label}</button>)}
          </div>
        </div>
        <div className="mx-adm-bar">
          <input type="search" aria-label={`Search ${label}`} placeholder={`Search ${label}…`} value={query} onChange={(e) => onChange({ query: e.target.value, page: 0 })} />
          <span className="mx-adm-chips" role="group" aria-label="Platform">Platform
            <Chip active={platform === "all"} onClick={() => onChange({ platform: "all", page: 0 })} n={counts.platform.all}>All</Chip>
            {(Object.keys(PLATFORM) as PlatformKey[]).map((p) => <Chip key={p} active={platform === p} onClick={() => onChange({ platform: p, page: 0 })} n={counts.platform[p]}>{PLATFORM[p]}</Chip>)}
          </span>
          <span className="mx-adm-chips" role="group" aria-label="Status">Status
            <Chip active={status === "all"} onClick={() => onChange({ status: "all", page: 0 })} n={counts.status.all}>All</Chip>
            <Chip active={status === "ACTIVE"} onClick={() => onChange({ status: "ACTIVE", page: 0 })} n={counts.status.ACTIVE}>Active</Chip>
            <Chip active={status === "PAUSED"} onClick={() => onChange({ status: "PAUSED", page: 0 })} n={counts.status.PAUSED}>Paused</Chip>
          </span>
          <span className="mx-adm-chips" role="group" aria-label="Activity">Activity
            <Chip active={spending === "all"} onClick={() => onChange({ spending: "all", page: 0 })} n={counts.spend.all}>All</Chip>
            <Chip active={spending === "spending"} onClick={() => onChange({ spending: "spending", page: 0 })} n={counts.spend.spending}>Spending now</Chip>
            <Chip active={spending === "none"} onClick={() => onChange({ spending: "none", page: 0 })} n={counts.spend.none}>No spend</Chip>
          </span>
        </div>
        <AdDetailDrawer row={openAd} currency={currency} onClose={() => setOpenAd(null)} extra={extra} />
        {error ? <EmptyState title={`Could not load the ${label}`} description={error} action={onRetry ? <Button onClick={onRetry}>Try again</Button> : undefined} />
          : loading && rows.length === 0 ? <p className="mx-note" role="status">Loading…</p>
          : rows.length === 0 ? (query.trim() || platform !== "all" || status !== "all" || spending !== "all"
            ? <EmptyState title={`No ${label} match`} description="Try another platform, status or search." />
            : <EmptyState title={`No ${label} yet`} description={`Your ${label} show here once a connected ad account has one.`} />) : (
          <>
            <div className="mx-table-wrap" aria-busy={loading || undefined}>
              <table className="mx-table mx-adm-table" data-testid="ad-manager-table">
                <caption className="mx-visually-hidden">{level === "campaigns" ? "Campaigns" : "Ads"} with the columns of the chosen set</caption>
                <thead><tr>{columns.map((c) => <th key={c.key} scope="col" data-align={c.align}>{c.header}</th>)}</tr></thead>
                <tbody>{rows.map((r) => <tr key={r.id} data-row={r.id}>{columns.map((c) => <td key={c.key} data-align={c.align}>{c.render(r)}</td>)}</tr>)}</tbody>
                <tfoot><tr>{columns.map((c, i) => <td key={c.key} data-align={c.align}>{i === 0 ? `Result from ${total} ${label}` : (totals[c.key] ?? "")}</td>)}</tr></tfoot>
              </table>
            </div>
            <div className="mx-adm-pager">
              <span data-testid="ad-manager-range">{current * PAGE + 1}–{Math.min(total, current * PAGE + rows.length)} of {total}</span>
              <span><button type="button" aria-label="Previous page" disabled={current === 0} onClick={() => onChange({ page: current - 1 })}>‹</button> <button type="button" aria-label="Next page" disabled={current >= pages - 1} onClick={() => onChange({ page: current + 1 })}>›</button></span>
            </div>
          </>
        )}
        {note ? <details className="mx-adm-about"><summary>About these numbers</summary>{note}</details> : null}
      </div>
    </Card>
  );
}

const sum = (rows: AdRow[], pick: (r: AdRow) => number | null) => rows.reduce((t, r) => t + (pick(r) ?? 0), 0);

/** The demo store's ad manager: filters, pages and totals are worked out here from the sample rows. */
export function AdManager({ campaigns, ads, verdicts, onOpen }: { campaigns: AdRow[]; ads: AdRow[]; verdicts?: Map<string, CampaignVerdict> | null; onOpen?: (row: AdRow) => void }) {
  const [state, setState] = useState<ManagerState>({ level: "campaigns", set: "economics", query: "", platform: "all", status: "all", spending: "all", profit: false, page: 0 });
  const patch = (p: Partial<ManagerState>) => setState((s) => ({ ...s, ...p }));
  const base = state.level === "campaigns" ? campaigns : ads;
  const count = (f: (r: AdRow) => boolean) => base.filter(f).length;
  const counts: ManagerCounts = {
    level: { campaigns: campaigns.length, ads: ads.length },
    platform: { all: base.length, meta: count((r) => r.channel === "meta"), tiktok: count((r) => r.channel === "tiktok"), google: count((r) => r.channel === "google") },
    status: { all: base.length, ACTIVE: count((r) => r.status === "ACTIVE"), PAUSED: count((r) => r.status === "PAUSED") },
    spend: { all: base.length, spending: count((r) => r.spend > 0), none: count((r) => r.spend === 0) },
  };
  const filtered = useMemo(() => base.filter((r) => (state.platform === "all" || r.channel === state.platform) && (state.status === "all" || r.status === state.status) && (state.spending === "all" || (state.spending === "spending" ? r.spend > 0 : r.spend === 0)) && r.name.toLowerCase().includes(state.query.trim().toLowerCase())), [base, state.platform, state.status, state.spending, state.query]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(state.page, pages - 1);
  const shown = filtered.slice(current * PAGE, current * PAGE + PAGE);
  const money = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);
  const money2 = guardMoney((n: number) => `EGP ${n.toFixed(2)}`);
  const spend = sum(filtered, (r) => r.spend), revenue = sum(filtered, (r) => r.revenue), results = sum(filtered, (r) => r.results);
  const totals: Record<string, React.ReactNode> = {
    budget: money(sum(filtered, (r) => r.budget)), spend: money(spend), roas: spend > 0 ? `${(revenue / spend).toFixed(2)}×` : dash,
    costPerPurchase: results > 0 ? money2(spend / results) : dash, revenue: money(revenue),
    results: n0(results), salesAfterSpend: money(sum(filtered, (r) => r.salesAfterSpend)), impressions: n0(sum(filtered, (r) => r.impressions)),
  };
  return <AdManagerView currency="EGP" state={{ ...state, page: current }} onChange={patch} rows={shown} total={filtered.length} counts={counts} totals={totals} verdicts={verdicts} onOpen={onOpen} />;
}
