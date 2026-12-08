"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { SCENARIOS, type Scenario } from "./types";
import { useDataSource, useDemoScenario } from "./scenario";

/** Switch the demo store between "no courier" and "Bosta". Only shown while demo data is on; the app otherwise shows real data. */
export function ScenarioSwitch({ live = false }: { live?: boolean } = {}) {
  const { store } = useSession();
  const [scenario, setScenario] = useDemoScenario(store?.id);
  const [source, setSource] = useDataSource(store?.id);
  const value = live && source === "live" ? "live" : scenario;
  // The app shows real data. The demo selector is only for people already looking at demo data, so they can pick a store or go back.
  if (source === "live") return null;
  const change = (next: string) => {
    if (next === "live") { setSource("live"); return; }
    setSource("demo");
    setScenario(next as Scenario);
  };
  return (
    <label className="mx-filter-field" data-testid="scenario-switch">
      <span>{live ? "Data" : "Demo store"}</span>
      <select aria-label="Demo scenario" value={value} onChange={(event) => change(event.target.value)}>
        {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        {live ? <option value="live">Live store (real data)</option> : null}
      </select>
    </label>
  );
}
