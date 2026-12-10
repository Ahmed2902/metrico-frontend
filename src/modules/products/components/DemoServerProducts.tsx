"use client";

import { useEffect, useState, type ReactNode } from "react";
import { EmptyState, KpiTile } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { useDemoScenario } from "@/modules/demo-data/scenario";
import { getDemoLeaderboard, type Leaderboard } from "../demo-products.api";
import { rowFromLeaderboard } from "../product-margin.model";
import { MarginTable } from "./MarginTable";

/* Demo data for Products, read from the server's demo dataset: the store's own catalogue with simulated sales, costs and stock, and the margins the server works out
   (some products on purpose with an Unknown margin). A store with no catalogue, or a server that cannot answer, falls back to the local sample list so the screen is never empty. */
export function DemoServerProducts({ storeId, currency, onOpen, fallback }: { storeId: string; currency: string; onOpen: (productId: string) => void; fallback: ReactNode }) {
  const { filters } = useSharedFilters();
  const [scenario] = useDemoScenario(storeId);
  const [state, setState] = useState<{ key: string; data: Leaderboard | null; failed: boolean } | null>(null);
  const key = `${storeId}|${scenario}|${filters.from}|${filters.to}`;
  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;
    getDemoLeaderboard(storeId, { from: filters.from, to: filters.to })
      .then((data) => { if (!cancelled) setState({ key, data, failed: false }); })
      .catch(() => { if (!cancelled) setState({ key, data: null, failed: true }); });
    return () => { cancelled = true; };
  }, [key, storeId, filters.from, filters.to]);

  if (!storeId) return <>{fallback}</>;
  if (!state || state.key !== key) return <EmptyState title="Loading…" />;
  if (state.failed || !state.data || state.data.items.length === 0) return <>{fallback}</>;
  const cur = state.data.currency || currency;
  const rows = state.data.items.map((i) => rowFromLeaderboard(i, cur));
  const unknown = state.data.ranking.unknownMarginProducts;
  return (
    <div className="mx-stack" data-testid="demo-server-products">
      <p className="mx-note" style={{ margin: 0 }}>Demo data from the server: your catalogue&apos;s products with simulated sales, costs and stock. Margin is contribution before ads over net revenue, worked out on the server.</p>
      <section aria-label="Totals">
        <div className="mx-grid">
          <KpiTile label="Products with sales" state={{ kind: "number", value: rows.length }} format={(n) => String(n)} />
          <KpiTile label="Margin unknown" state={{ kind: "number", value: unknown }} format={(n) => `${n} ${n === 1 ? "product" : "products"}`} hint={unknown > 0 ? "A cost is missing, or nothing sold in this range" : undefined} />
        </div>
      </section>
      <MarginTable rows={rows} currency={cur} onOpen={onOpen} />
    </div>
  );
}
