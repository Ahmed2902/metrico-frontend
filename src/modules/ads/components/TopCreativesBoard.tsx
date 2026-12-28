"use client";

import { useMemo, useState } from "react";
import { guardMoney } from "@/shared/lib/money-access";
import { Card, ChannelMark, CreativeThumb, EmptyState } from "@/shared/design-system";
import { type AdRow } from "../ad-manager.model";
import { AdDetailDrawer } from "./AdDetailDrawer";
import "./ad-manager.css";

const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const pct = (n: number) => `${Number(n.toFixed(1))}%`;
const compact = (n: number) => (n >= 1000 ? `${Number((n / 1000).toFixed(1))}k` : String(Math.round(n)));
const dash = <span className="mx-unknown" data-value-state="unknown" aria-label="Not reported">—</span>;

type Col = { key: keyof AdRow; header: string; fmt: (n: number) => string; better: "high" | "low" };
const colsFor = (money: (n: number) => string, money2: (n: number) => string): Col[] => [
  { key: "spend", header: "Spend", fmt: money, better: "high" },
  { key: "revenue", header: "Purchase value", fmt: money, better: "high" },
  { key: "roas", header: "ROAS", fmt: (n) => `${n.toFixed(2)}×`, better: "high" },
  { key: "ctr", header: "CTR", fmt: pct, better: "high" },
  { key: "costPerClick", header: "Cost per link click", fmt: money2, better: "low" },
  { key: "cpm", header: "CPM", fmt: money2, better: "low" },
  { key: "avgOrder", header: "Avg. order", fmt: money2, better: "high" },
  { key: "atcRate", header: "Click → cart", fmt: pct, better: "high" },
  { key: "results", header: "Purchases", fmt: n0, better: "high" },
  { key: "viewRate3s", header: "3-sec view rate", fmt: pct, better: "high" },
  { key: "holdRate", header: "Hold rate", fmt: pct, better: "high" },
  { key: "outboundCtr", header: "Outbound CTR", fmt: pct, better: "high" },
  { key: "clickToPurchase", header: "Click → purchase", fmt: pct, better: "high" },
];

/** The cut-off for the best third of a column: values at or beyond it get the soft green. */
function thirdCut(values: number[], better: "high" | "low"): number | null {
  if (values.length < 3) return null;
  const sorted = [...values].sort((a, b) => (better === "high" ? b - a : a - b));
  return sorted[Math.max(0, Math.ceil(sorted.length / 3) - 1)]!;
}

/* Top creatives (preview data): spend and ROAS side by side for the ads you tick, with the artwork under each pair, and a table of every ad with the best third of each column marked.
   Numbers are what the platform reports for the ad; ROAS here is the platform's, never Shopify's. */
/** The ad's artwork: the platform's picture when there is one, otherwise the sample art, otherwise a neutral square. */
function Art({ r, size }: { r: AdRow; size: "sm" | "lg" }) {
  if (r.imageUrl) return <span className="mx-adm-art" data-size={size}><img src={r.imageUrl} alt={`${r.name} in the ad`} loading="lazy" /></span>;
  if (!r.productId) return <span className="mx-adm-art" data-size={size} data-empty="true" role="img" aria-label="No artwork from the platform">{r.kind === "video" ? "▶" : "▣"}</span>;
  return <CreativeThumb productId={r.productId} productTitle={r.productTitle} channel={r.channel} name={r.name} video={r.kind === "video"} size={size === "lg" ? "lg" : "sm"} />;
}

export function TopCreativesBoard({ rows, currency = "EGP", extra }: { rows: AdRow[]; currency?: string; /** More about an ad, inside its panel. */ extra?: (row: AdRow) => React.ReactNode }) {
  const money = useMemo(() => guardMoney((n: number) => `${currency} ${Math.round(n).toLocaleString("en-US")}`), [currency]);
  const money2 = useMemo(() => guardMoney((n: number) => `${currency} ${n.toFixed(2)}`), [currency]);
  const COLS = useMemo(() => colsFor(money, money2), [money, money2]);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(rows.slice().sort((a, b) => b.spend - a.spend).slice(0, 8).map((r) => r.id)));
  const [openAd, setOpenAd] = useState<AdRow | null>(null);
  const [view, setView] = useState<"bars" | "gallery">("bars");
  const [showSpend, setShowSpend] = useState(true);
  const [showRoas, setShowRoas] = useState(true);
  const sorted = useMemo(() => rows.slice().sort((a, b) => b.spend - a.spend), [rows]);
  const chart = sorted.filter((r) => picked.has(r.id)).slice(0, 8);
  const cuts = useMemo(() => Object.fromEntries(COLS.map((c) => [c.key, thirdCut(sorted.map((r) => r[c.key]).filter((v): v is number => typeof v === "number"), c.better)])), [sorted, COLS]);
  if (rows.length === 0) return <EmptyState title="No creatives in these dates" description="Pick a longer range or connect an ad account." />;
  const maxSpend = Math.max(1, ...chart.map((r) => r.spend)), maxRoas = Math.max(1, ...chart.map((r) => r.roas ?? 0));
  const H = 200;
  const best = sorted.filter((r) => r.roas !== null && r.spend >= 200).sort((a, b) => (b.roas ?? 0) - (a.roas ?? 0))[0];
  return (
    <div className="mx-stack" data-testid="top-creatives">
      <Card>
        <div className="mx-adm-head">
          <span className="mx-adm-chips" role="group" aria-label="Chart series">
            <button type="button" aria-pressed={showSpend} onClick={() => setShowSpend((v) => !v)}>● Spend</button>
            <button type="button" aria-pressed={showRoas} onClick={() => setShowRoas((v) => !v)}>● ROAS</button>
          </span>
          <div className="mx-adm-sets" role="group" aria-label="Chart view">
            <button type="button" aria-pressed={view === "bars"} onClick={() => setView("bars")}>Bars</button>
            <button type="button" aria-pressed={view === "gallery"} onClick={() => setView("gallery")}>Gallery</button>
          </div>
        </div>
        {view === "bars" ? (
          <div data-testid="creatives-bars" style={{ display: "grid", gridTemplateColumns: `repeat(${Math.max(1, chart.length)}, minmax(70px, 1fr))`, gap: 8, alignItems: "end", marginBlockStart: 12, overflowX: "auto" }}>
            {chart.map((r) => (
              <figure key={r.id} style={{ margin: 0, display: "grid", gap: 6, justifyItems: "center" }} data-creative={r.id}>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 4, blockSize: H }}>
                  {showSpend ? <div title={`Spend ${money(r.spend)}`} style={{ inlineSize: 22, blockSize: Math.max(4, (r.spend / maxSpend) * (H - 20)), background: "var(--mx-chart-1)", borderRadius: "6px 6px 0 0", position: "relative" }}><span style={{ position: "absolute", insetBlockStart: -16, insetInlineStart: "50%", transform: "translateX(-50%)", fontSize: 11 }}>{compact(r.spend)}</span></div> : null}
                  {showRoas ? <div title={r.roas === null ? "ROAS not reported" : `ROAS ${r.roas.toFixed(2)}×`} style={{ inlineSize: 22, blockSize: r.roas === null ? 4 : Math.max(4, (r.roas / maxRoas) * (H - 20)), background: "var(--mx-chart-2)", borderRadius: "6px 6px 0 0", position: "relative", opacity: r.roas === null ? 0.3 : 1 }}><span style={{ position: "absolute", insetBlockStart: -16, insetInlineStart: "50%", transform: "translateX(-50%)", fontSize: 11 }}>{r.roas === null ? "—" : `${r.roas.toFixed(2)}×`}</span></div> : null}
                </div>
                <Art r={r} size="sm" />
                <figcaption style={{ fontSize: 11, textAlign: "center", maxInlineSize: 90, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r.name}>{r.name}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <ul className="mx-creative-grid" data-testid="creatives-gallery" style={{ marginBlockStart: 12 }}>
            {chart.map((r) => <li key={r.id}><Art r={r} size="lg" /><p className="mx-note" style={{ margin: "4px 0 0" }}>{r.name} · {r.roas === null ? "ROAS —" : `${r.roas.toFixed(2)}×`}</p></li>)}
          </ul>
        )}
        <p className="mx-note" style={{ margin: "12px 0 0" }}>Showing {chart.length} of {rows.length}. Tick rows in the table to change which.</p>
        {best ? <p style={{ margin: "6px 0 0" }} data-testid="best-roas">🏆 Best ROAS among ads that spent at least {money(200)}: <strong>{best.name}</strong> — {best.roas!.toFixed(2)}× on {money(best.spend)}</p> : null}
      </Card>

      <Card padded={false}>
        <div style={{ padding: "12px 16px" }}>
          <strong>{rows.length} creatives</strong> <span className="mx-note">Purchases as the platforms report them · <span className="mx-heat" style={{ padding: "1px 6px", borderRadius: 4 }}>Best third of each column</span></span>
        </div>
        <div className="mx-table-wrap">
          <table className="mx-table mx-adm-table mx-cr-table" data-testid="creatives-table">
            <caption className="mx-visually-hidden">Creatives with what the platform reports for each</caption>
            <thead><tr><th scope="col">Ad</th><th scope="col">Status</th>{COLS.map((c) => <th key={c.key} scope="col" data-align="end">{c.header}</th>)}</tr></thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.id} data-row={r.id}>
                  <th scope="row">
                    <span className="mx-cr-ad">
                      <input type="checkbox" aria-label={`Show ${r.name} in the chart`} checked={picked.has(r.id)} onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(r.id); else n.delete(r.id); return n; })} />
                      <Art r={r} size="sm" />
                      <span className="mx-cr-text"><button type="button" className="mx-link-button" onClick={() => setOpenAd(r)} aria-label={`Open ${r.name}`} title={r.name}><strong>{r.name}</strong></button><span className="mx-note"><ChannelMark channel={r.channel} size={14} /> <span style={{ textTransform: "capitalize" }}>{r.kind}</span></span></span>
                    </span>
                  </th>
                  <td><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span className="mx-adm-dot" data-status={r.status} aria-hidden="true" />{r.status === "ACTIVE" ? "Active" : "Paused"}</span></td>
                  {COLS.map((c) => {
                    const v = r[c.key];
                    const cut = cuts[c.key];
                    const hot = typeof v === "number" && cut !== null && cut !== undefined && (c.better === "high" ? v >= cut : v <= cut);
                    return <td key={c.key} data-align="end" className={hot ? "mx-heat" : undefined} data-best={hot ? "true" : undefined}>{typeof v === "number" ? c.fmt(v) : dash}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <AdDetailDrawer row={openAd} currency={currency} onClose={() => setOpenAd(null)} extra={extra} />
    </div>
  );
}
