"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { storeToday } from "@/shared/lib/store-time";
import { useDataSource, useDemoScenario } from "./scenario";
import { SERVER_AREAS, areaClient, type AreaClient } from "./sources";
import type { ApiResult, AreaKey, Scenario } from "./types";

/** The one hook screens use to load an area's data. A `load` with nothing to ask answers null. */
export function useAreaData<T>(area: AreaKey, load: (client: AreaClient, range: { from: string; to: string }, comparison: { from: string; to: string } | null) => Promise<ApiResult<T> | null>, extraKey = "") {
  const { store } = useSession();
  const { filters, timeZone } = useSharedFilters();
  const [scenario, setScenario] = useDemoScenario(store?.id);
  const [source] = useDataSource(store?.id);
  // On the demo source the same screens read the same endpoints; the request layer asks for the server's demo store.
  const wantLive = SERVER_AREAS.has(area);
  const [state, setState] = useState<{ data: ApiResult<T> | null; error: string | null; key: string }>({ data: null, error: null, key: "" });
  const today = useMemo(() => storeToday(timeZone), [timeZone]);
  const requestKey = `${area}|${source === "live" ? "live" : scenario}|${filters.from}|${filters.to}|${filters.comparison?.from ?? ""}|${filters.comparison?.to ?? ""}|${today}|${extraKey}`;
  // Real data for an area that has no real source yet: nothing is loaded, and sample data is never served in its place.
  const noRealSource = source === "live" && !SERVER_AREAS.has(area);
  const demo = !wantLive && !noRealSource;

  useEffect(() => {
    if (noRealSource) return;
    let cancelled = false;
    load(areaClient(store?.id ?? null, scenario, today), { from: filters.from, to: filters.to }, filters.comparison)
      .then((data) => { if (!cancelled) setState({ data, error: null, key: requestKey }); })
      .catch((error: unknown) => { if (!cancelled) setState({ data: null, error: error instanceof Error ? error.message : "Could not load data.", key: requestKey }); });
    return () => { cancelled = true; };
    // load is a stable per-screen function; request identity is captured by requestKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const loading = !noRealSource && state.key !== requestKey;
  if (noRealSource) return { data: null as T | null, error: null as string | null, loading: false, isDemo: false, isLive: false, scenario: scenario as Scenario, setScenario, filters };
  // On real data whether a courier is connected comes from the answer, never from the demo store that was last picked.
  const shown: Scenario = wantLive ? (state.data?.meta.scenario ?? "no-courier") : (scenario as Scenario);
  return { data: loading ? null : state.data?.data ?? null, error: loading ? null : state.error, loading, isDemo: demo, isLive: wantLive, scenario: shown, setScenario, filters };
}
