"use client";

import { useEffect, useState } from "react";
import { guardMoney } from "@/shared/lib/money-access";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getAdManager, rowFromManagerItem, type ManagerResponse } from "../ad-manager.api";
import { AdManagerView, PAGE, type ManagerCounts, type ManagerState } from "./AdManager";
import { LiveRowMore } from "./LiveRowMore";
import type { CampaignCounts } from "../no-campaigns";
import { useCampaignVerdicts } from "../useCampaignVerdicts";
import { inCurrency, rowCurrency, type AdRow } from "../ad-manager.model";

const PROVIDER = { meta: "META", tiktok: "TIKTOK", google: "GOOGLE_ADS" } as const;
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const dash = <span className="mx-unknown" data-value-state="unknown" aria-label="Not reported">—</span>;

/* The ad manager on the store's real ad accounts. The server filters, sorts, pages and adds up the whole filtered list; nothing is worked out here. */
/** Two of the server's notes name the empty value the way code does; a merchant sees an empty cell. */
const plainNote = (x: string) => x.replace("other platforms show null", "other platforms do not report them").replace("is null in the spend series, not 0", "is left empty in the daily spend, not 0");

export function LiveAdManager({ storeId, currency, onOpen, onCampaigns }: { storeId: string; currency: string; onOpen?: (row: AdRow) => void; /** How many campaigns each platform has in all, for the rest of the page. */ onCampaigns?: (counts: CampaignCounts) => void }) {
  const { filters } = useSharedFilters();
  const verdicts = useCampaignVerdicts(storeId);
  const [state, setState] = useState<ManagerState>({ level: "campaigns", set: "economics", query: "", platform: "all", status: "all", spending: "all", profit: false, page: 0 });
  const [debounced, setDebounced] = useState("");
  const [data, setData] = useState<ManagerResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [n, setN] = useState(0);
  const [other, setOther] = useState<{ campaigns: number | null; ads: number | null }>({ campaigns: null, ads: null });
  useEffect(() => { const t = setTimeout(() => setDebounced(state.query), 300); return () => clearTimeout(t); }, [state.query]);
  useEffect(() => {
    let off = false;
    setLoading(true);
    getAdManager(storeId, {
      from: filters.from, to: filters.to, level: state.level === "campaigns" ? "campaign" : "ad", page: state.page + 1, limit: PAGE, search: debounced,
      provider: state.platform === "all" ? undefined : PROVIDER[state.platform], status: state.status === "all" ? undefined : state.status, activity: state.spending === "all" ? undefined : state.spending === "spending" ? "SPENDING" : "NO_SPEND",
    })
      .then((d) => { if (!off) { setData(d); setError(null); setLoading(false); } })
      .catch((e: unknown) => { if (!off) { setError(e instanceof Error ? e.message : "Could not load."); setLoading(false); } });
    return () => { off = true; };
  }, [storeId, filters.from, filters.to, state.level, state.page, state.platform, state.status, state.spending, debounced, n]);
  // The count on each level button: the other level is asked for one row, only to read its total. A level the plan does not include stays without a count.
  useEffect(() => {
    let off = false;
    const ask = (level: "campaign" | "ad") => getAdManager(storeId, { from: filters.from, to: filters.to, level, page: 1, limit: 1 }).then((d) => { if (!off && level === "campaign") onCampaigns?.(d.total === 0 ? {} : d.counts?.byProvider ?? null); return d.total; }).catch(() => null);
    Promise.all([ask("campaign"), ask("ad")]).then(([campaigns, ads]) => { if (!off) setOther({ campaigns, ads }); });
    return () => { off = true; };
  }, [storeId, filters.from, filters.to, onCampaigns]);
  const cur = rowCurrency(data?.items[0] ?? null, currency); // the server sends totals only when every filtered row is in one currency
  const money = guardMoney((v: number) => inCurrency(v, cur));
  const money2 = guardMoney((v: number) => inCurrency(v, cur, 2));
  const rows = (data?.items ?? []).map((i) => rowFromManagerItem(i, state.level === "campaigns" ? "campaign" : "image"));
  const by = data?.counts;
  const all = data?.total;
  const counts: ManagerCounts = {
    level: other,
    platform: { all: all ?? 0, meta: by?.byProvider?.META ?? 0, tiktok: by?.byProvider?.TIKTOK ?? 0, google: by?.byProvider?.GOOGLE_ADS ?? 0 },
    status: { all: all ?? 0, ACTIVE: by?.byStatus?.ACTIVE ?? 0, PAUSED: by?.byStatus?.PAUSED ?? 0 },
    spend: { all: all ?? 0, spending: by?.byActivity?.SPENDING ?? 0, none: by?.byActivity?.NO_SPEND ?? 0 },
  };
  const t = data?.totals;
  const m = (v: number | null | undefined, f: (x: number) => string) => (v === null || v === undefined ? dash : f(v));
  const totals: Record<string, React.ReactNode> = t ? {
    spend: m(t.spend, money), roas: m(t.roas, (v) => `${v.toFixed(2)}×`), costPerPurchase: m(t.costPerPurchase, money2), costPerAddToCart: m(t.costPerAddToCart, money2), revenue: m(t.revenue, money),
    results: m(t.results, n0), costPerResult: m(t.costPerResult, money2), impressions: m(t.impressions, n0), reach: m(t.reach, n0), cpm: m(t.cpm, money2),
    ctr: m(t.ctrLink, (v) => `${Number((v * 100).toFixed(1))}%`), lpvRate: m(t.lpvRate, (v) => `${Number((v * 100).toFixed(1))}%`), atcRate: m(t.atcRate, (v) => `${Number((v * 100).toFixed(1))}%`), cvrOfLpv: m(t.cvr, (v) => `${Number((v * 100).toFixed(1))}%`),
  } : {};
  const notes = [data?.totalsNote, ...(data?.notes ?? [])].filter((x): x is string => Boolean(x));
  return (
    <AdManagerView
      currency={currency} state={state} onChange={(p) => setState((s) => ({ ...s, ...p }))} rows={rows} total={data?.total ?? 0} counts={counts} totals={totals}
      verdicts={verdicts} loading={loading} error={error} extra={(row) => <LiveRowMore storeId={storeId} kind={row.kind === "campaign" ? "campaigns" : "ads"} id={row.id} currency={rowCurrency(row, currency) ?? ""} from={filters.from} to={filters.to} />} onRetry={() => setN((v) => v + 1)} onOpen={onOpen}
      note={notes.length ? <ul className="mx-plain" data-testid="ad-manager-notes">{notes.map((x) => <li key={x} className="mx-note">{plainNote(x)}</li>)}</ul> : null}
    />
  );
}
