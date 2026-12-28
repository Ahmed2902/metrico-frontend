"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState } from "@/shared/design-system";
import { FilterChips } from "@/shared/design-system/kit";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getAdManager, rowFromManagerItem, type ManagerResponse } from "../ad-manager.api";
import { LiveRowMore } from "./LiveRowMore";
import { TopCreativesBoard } from "./TopCreativesBoard";

/* Top creatives on the store's real ad accounts: the ads the server lists by spend, with the platform's own spend, ROAS and rates. Results and revenue are platform-attributed, not Shopify.
   Fields only Meta reports stay a dash on the other platforms, and an ad with no artwork gets a neutral square. */
export function LiveCreativesBoard({ storeId, currency }: { storeId: string; currency: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<ManagerResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    setData(null);
    getAdManager(storeId, { from: filters.from, to: filters.to, level: "ad", page: 1, limit: 100, sort: "spend", direction: "desc" })
      .then((d) => { if (!off) { setData(d); setError(null); } })
      .catch((e: unknown) => { if (!off) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { off = true; };
  }, [storeId, filters.from, filters.to, n]);
  if (error) return <EmptyState title="Could not load the creatives" description={error} action={<Button onClick={() => setN((v) => v + 1)}>Try again</Button>} />;
  if (!data) return <p className="mx-note" role="status">Loading…</p>;
  // The board ranks, charts and marks the best of each column, which only means something inside one currency. With more than one, each has its own board.
  const currencies = [...new Set(data.items.map((i) => i.currency ?? ""))];
  const cur = picked !== null && currencies.includes(picked) ? picked : currencies[0] ?? currency;
  const items = data.items.filter((i) => (i.currency ?? "") === cur);
  return (
    <div data-testid="live-creatives">
      {currencies.length > 1 ? (
        <div className="mx-stack" data-testid="creatives-currency" style={{ marginBlockEnd: "var(--mx-space-3)" }}>
          <FilterChips ariaLabel="Currency" value={cur} onChange={setPicked} chips={currencies.map((c) => ({ id: c, label: c || "Currency not reported", count: data.items.filter((i) => (i.currency ?? "") === c).length }))} />
          <p className="mx-note" style={{ margin: 0 }}>Your ad accounts use more than one currency. Nothing is converted, so ads are compared one currency at a time.</p>
        </div>
      ) : null}
      <TopCreativesBoard key={cur} rows={items.map((i) => rowFromManagerItem(i, "image"))} currency={cur} extra={(r) => <LiveRowMore storeId={storeId} kind="ads" id={r.id} currency={cur || currency} from={filters.from} to={filters.to} />} />
      {data.total > data.items.length ? <p className="mx-note">Showing the {data.items.length} ads that spent the most, of {data.total}.</p> : null}
    </div>
  );
}
