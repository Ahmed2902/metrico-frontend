"use client";

import { useEffect, useState } from "react";
import { LoadingState } from "@/shared/design-system";
import { getAdsEntity, type RoasDrivers } from "../ads-read.api";
import { RoasDriversView } from "./RoasDriversCard";

/* What moved the ROAS of one campaign or ad (AHM-306), read when its drawer opens. The split is the server's, the same one the AI tools read. */
export function LiveRowDrivers({ storeId, kind, id, currency, from, to }: { storeId: string; kind: "campaigns" | "ads"; id: string; currency: string; from: string; to: string }) {
  const [state, setState] = useState<{ drivers: RoasDrivers | null } | { error: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    setState(null);
    getAdsEntity(storeId, kind, id, { from, to })
      .then((item) => { if (!cancelled) setState({ drivers: item?.roasDrivers ?? null }); })
      .catch((e: unknown) => { if (!cancelled) setState({ error: e instanceof Error ? e.message : "Could not load what moved ROAS." }); });
    return () => { cancelled = true; };
  }, [storeId, kind, id, from, to]);
  return (
    <section aria-label="What moved ROAS" data-testid="row-roas-drivers" className="mx-stack">
      <h3 className="mx-section-title" style={{ margin: 0 }}>What moved ROAS</h3>
      {!state ? <LoadingState lines={2} compact /> : "error" in state ? <p className="mx-note" role="status" style={{ margin: 0 }}>{state.error}</p>
        : state.drivers ? <RoasDriversView result={state.drivers} currency={currency} /> : <p className="mx-note" style={{ margin: 0 }}>There is nothing to compare in these periods.</p>}
    </section>
  );
}
