"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getAdManager, rowFromManagerItem, type ManagerResponse } from "../ad-manager.api";
import { TopCreativesBoard } from "./TopCreativesBoard";

/* Top creatives on the store's real ad accounts: the ads the server lists by spend, with the platform's own spend, ROAS and rates. Results and revenue are platform-attributed, not Shopify.
   Fields only Meta reports stay a dash on the other platforms, and an ad with no artwork gets a neutral square. */
export function LiveCreativesBoard({ storeId, currency }: { storeId: string; currency: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<ManagerResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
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
  const cur = data.items[0]?.currency ?? currency;
  return (
    <div data-testid="live-creatives">
      <TopCreativesBoard rows={data.items.map((i) => rowFromManagerItem(i, "image"))} currency={cur} />
      {data.total > data.items.length ? <p className="mx-note">Showing the {data.items.length} ads that spent the most, of {data.total}.</p> : null}
    </div>
  );
}
