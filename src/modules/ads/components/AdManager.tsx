"use client";

import { useMemo, useState } from "react";
import { guardMoney } from "@/shared/lib/money-access";
import { Card, ChannelMark, EmptyState, Sparkline, type Column } from "@/shared/design-system";
import { COLUMN_SETS, type AdRow, type AdStatus, type ColumnSetId } from "../ad-manager.model";
import "./ad-manager.css";

const PLATFORM = { meta: "Meta", tiktok: "TikTok", google: "Google Ads" } as const;
const PAGE = 10;
const money = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);
const money2 = guardMoney((n: number) => `EGP ${n.toFixed(2)}`);
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const pct = (n: number) => `${Number(n.toFixed(1))}%`;
const dash = <span className="mx-unknown" data-value-state="unknown" aria-label="Not reported">—</span>;
const cell = (v: number | string | null | undefined, f: (n: number) => string) => (v === null || v === undefined ? dash : typeof v === "string" ? v : f(v));
const roasTone = (n: number) => (n >= 3 ? "good" : n >= 2 ? "mid" : "bad");

type Def = { key: string; header: string; render: (r: AdRow) => React.ReactNode; total?: (rows: AdRow[]) => React.ReactNode };
const sum = (rows: AdRow[], pick: (r: AdRow) => number | null) => rows.reduce((t, r) => t + (pick(r) ?? 0), 0);

/* The ad manager (preview data): campaigns or ads for every connected platform in one table. Read only: nothing here pauses, moves budget or edits an ad on the platform, it
   only shows what each platform reports. Column sets pick what to look at; the totals row adds up the rows on screen. */
export function AdManager({ campaigns, ads, onOpen }: { campaigns: AdRow[]; ads: AdRow[]; onOpen?: (row: AdRow) => void }) {
  const [level, setLevel] = useState<"campaigns" | "ads">("campaigns");
  const [set, setSet] = useState<ColumnSetId>("economics");
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<"all" | keyof typeof PLATFORM>("all");
  const [status, setStatus] = useState<"all" | AdStatus>("all");
  const [spending, setSpending] = useState<"all" | "spending" | "none">("all");
  const [profit, setProfit] = useState(false);
  const [page, setPage] = useState(0);
  const base = level === "campaigns" ? campaigns : ads;
  const counts = { platform: (p: string) => base.filter((r) => p === "all" || r.channel === p).length, status: (s: string) => base.filter((r) => s === "all" || r.status === s).length, spend: (k: string) => base.filter((r) => k === "all" || (k === "spending" ? r.spend > 0 : r.spend === 0)).length };
  const rows = useMemo(() => base.filter((r) => (platform === "all" || r.channel === platform) && (status === "all" || r.status === status) && (spending === "all" || (spending === "spending" ? r.spend > 0 : r.spend === 0)) && r.name.toLowerCase().includes(query.trim().toLowerCase())), [base, platform, status, spending, query]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * PAGE, current * PAGE + PAGE);

  const defs: Record<string, Def> = {
    budget: { key: "budget", header: "Budget", render: (r) => cell(r.budget, money), total: (rs) => money(sum(rs, (r) => r.budget)) },
    spend: { key: "spend", header: "Spend", render: (r) => money(r.spend), total: (rs) => money(sum(rs, (r) => r.spend)) },
    roas: { key: "roas", header: "ROAS", render: (r) => (r.roas === null ? dash : <span className="mx-adm-roas" data-tone={roasTone(r.roas)}>{r.roas.toFixed(2)}×</span>), total: (rs) => { const s = sum(rs, (r) => r.spend), v = sum(rs, (r) => r.revenue); return s > 0 ? `${(v / s).toFixed(2)}×` : dash; } },
    costPerAddToCart: { key: "costPerAddToCart", header: "Cost per add to cart", render: (r) => cell(r.costPerAddToCart, money2) },
    costPerPurchase: { key: "costPerPurchase", header: "Cost per purchase", render: (r) => cell(r.costPerPurchase, money2), total: (rs) => { const p = sum(rs, (r) => r.results); return p > 0 ? money2(sum(rs, (r) => r.spend) / p) : dash; } },
    revenue: { key: "revenue", header: profit ? "Sales after ad spend" : "Revenue", render: (r) => (profit ? cell(r.salesAfterSpend, money) : cell(r.revenue, money)), total: (rs) => money(profit ? sum(rs, (r) => r.salesAfterSpend) : sum(rs, (r) => r.revenue)) },
    budgetUsedPct: { key: "budgetUsedPct", header: "Budget used", render: (r) => cell(r.budgetUsedPct, pct) },
    results: { key: "results", header: "Results", render: (r) => cell(r.results, n0), total: (rs) => n0(sum(rs, (r) => r.results)) },
    costPerResult: { key: "costPerResult", header: "Cost per result", render: (r) => cell(r.costPerResult, money2) },
    ctr: { key: "ctr", header: "CTR (link)", render: (r) => cell(r.ctr, pct) },
    lpvRate: { key: "lpvRate", header: "LPV rate", render: (r) => cell(r.lpvRate, pct) },
    atcRate: { key: "atcRate", header: "ATC rate", render: (r) => cell(r.atcRate, pct) },
    cvrOfLpv: { key: "cvrOfLpv", header: "CVR (of LPV)", render: (r) => cell(r.cvrOfLpv, pct) },
    frequency: { key: "frequency", header: "Frequency", render: (r) => cell(r.frequency, (n) => n.toFixed(2)) },
    salesAfterSpend: { key: "salesAfterSpend", header: "Sales after ad spend", render: (r) => cell(r.salesAfterSpend, money), total: (rs) => money(sum(rs, (r) => r.salesAfterSpend)) },
    impressions: { key: "impressions", header: "Impressions", render: (r) => cell(r.impressions, n0), total: (rs) => n0(sum(rs, (r) => r.impressions)) },
    reach: { key: "reach", header: "Reach", render: (r) => cell(r.reach, n0) },
    cpm: { key: "cpm", header: "CPM", render: (r) => cell(r.cpm, money2) },
    daysLive: { key: "daysLive", header: "Days live", render: (r) => n0(r.daysLive) },
    objective: { key: "objective", header: "Objective", render: (r) => r.objective },
  };
  const keys = (COLUMN_SETS.find((s) => s.id === set) ?? COLUMN_SETS[0]).keys.filter((k) => !(profit && k === "salesAfterSpend" && (COLUMN_SETS.find((s) => s.id === set)!.keys as readonly string[]).includes("revenue")));
  const columns: Column<AdRow>[] = [
    { key: "name", header: level === "campaigns" ? "Campaign" : "Ad", render: (r) => (
      <span className="mx-adm-name"><span className="mx-adm-dot" data-status={r.status} title={r.status === "ACTIVE" ? "Active" : "Paused"} aria-label={r.status === "ACTIVE" ? "Active" : "Paused"} /><ChannelMark channel={r.channel} size={20} />
        {onOpen ? <button type="button" className="mx-link-button" onClick={() => onOpen(r)} title={r.name}><strong>{r.name}</strong></button> : <strong title={r.name}>{r.name}</strong>}</span>
    ) },
    { key: "trend", header: "Daily spend", render: (r) => (r.daily.length > 1 ? <span className="mx-dots-trend"><Sparkline values={r.daily} height={24} /></span> : dash) },
    ...keys.map((k) => ({ key: k, header: defs[k]!.header, align: (k === "objective" ? "start" : "end") as "start" | "end", render: defs[k]!.render })),
  ];
  const label = level === "campaigns" ? "campaigns" : "ads";
  const Chip = ({ active, onClick, children, n }: { active: boolean; onClick: () => void; children: React.ReactNode; n: number }) => <button type="button" aria-pressed={active} onClick={() => { onClick(); setPage(0); }}>{children}<small>{n}</small></button>;
  return (
    <Card>
      <div data-testid="ad-manager">
        <div className="mx-adm-head">
          <div><h3>Ad manager</h3><p className="mx-note" style={{ margin: 0 }}>What each platform reports for your campaigns and ads. Read only: nothing here changes an ad on the platform.</p></div>
          <div className="mx-adm-switches">
            <label><input type="checkbox" checked={profit} onChange={(e) => setProfit(e.target.checked)} /> Profit after ads</label>
          </div>
        </div>
        <div className="mx-adm-bar">
          <div className="mx-adm-sets" role="group" aria-label="Level">
            <button type="button" aria-pressed={level === "campaigns"} onClick={() => { setLevel("campaigns"); setPage(0); }}>Campaigns <small>{campaigns.length}</small></button>
            <button type="button" aria-pressed={level === "ads"} onClick={() => { setLevel("ads"); setPage(0); }}>Ads <small>{ads.length}</small></button>
          </div>
          <div className="mx-adm-sets" role="group" aria-label="Columns shown" style={{ marginInlineStart: "auto" }}>
            {COLUMN_SETS.map((s) => <button key={s.id} type="button" aria-pressed={set === s.id} onClick={() => setSet(s.id)}>{s.label}</button>)}
          </div>
        </div>
        <div className="mx-adm-bar">
          <input type="search" aria-label={`Search ${label}`} placeholder={`Search ${label}…`} value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
          <span className="mx-adm-chips" role="group" aria-label="Platform">Platform
            <Chip active={platform === "all"} onClick={() => setPlatform("all")} n={counts.platform("all")}>All</Chip>
            {(Object.keys(PLATFORM) as (keyof typeof PLATFORM)[]).map((p) => <Chip key={p} active={platform === p} onClick={() => setPlatform(p)} n={counts.platform(p)}>{PLATFORM[p]}</Chip>)}
          </span>
          <span className="mx-adm-chips" role="group" aria-label="Status">Status
            <Chip active={status === "all"} onClick={() => setStatus("all")} n={counts.status("all")}>All</Chip>
            <Chip active={status === "ACTIVE"} onClick={() => setStatus("ACTIVE")} n={counts.status("ACTIVE")}>Active</Chip>
            <Chip active={status === "PAUSED"} onClick={() => setStatus("PAUSED")} n={counts.status("PAUSED")}>Paused</Chip>
          </span>
          <span className="mx-adm-chips" role="group" aria-label="Activity">Activity
            <Chip active={spending === "all"} onClick={() => setSpending("all")} n={counts.spend("all")}>All</Chip>
            <Chip active={spending === "spending"} onClick={() => setSpending("spending")} n={counts.spend("spending")}>Spending now</Chip>
            <Chip active={spending === "none"} onClick={() => setSpending("none")} n={counts.spend("none")}>No spend</Chip>
          </span>
        </div>
        {rows.length === 0 ? <EmptyState title={`No ${label} match`} description="Try another platform, status or search." /> : (
          <>
            <div className="mx-table-wrap">
              <table className="mx-table mx-adm-table" data-testid="ad-manager-table">
                <caption className="mx-visually-hidden">{level === "campaigns" ? "Campaigns" : "Ads"} with the columns of the chosen set</caption>
                <thead><tr>{columns.map((c) => <th key={c.key} scope="col" data-align={c.align ?? "start"}>{c.header}</th>)}</tr></thead>
                <tbody>{shown.map((r) => <tr key={r.id} data-row={r.id}>{columns.map((c) => <td key={c.key} data-align={c.align ?? "start"}>{c.render(r)}</td>)}</tr>)}</tbody>
                <tfoot><tr>{columns.map((c, i) => <td key={c.key} data-align={c.align ?? "start"}>{i === 0 ? `Result from ${rows.length} ${label}` : (defs[c.key]?.total ? defs[c.key]!.total!(rows) : "")}</td>)}</tr></tfoot>
              </table>
            </div>
            <div className="mx-adm-pager">
              <span data-testid="ad-manager-range">{current * PAGE + 1}–{Math.min(rows.length, current * PAGE + PAGE)} of {rows.length}</span>
              <span><button type="button" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)}>‹</button> <button type="button" aria-label="Next page" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>›</button></span>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
