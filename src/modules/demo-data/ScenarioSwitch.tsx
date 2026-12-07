"use client";

import { useSearchParams } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import { SCENARIOS, type Scenario } from "./types";
import { useDataSource, useDemoScenario } from "./scenario";

/** Switch the demo store between "no courier" and "Bosta". Shown wherever demo data is shown. */
export function ScenarioSwitch({ live = false }: { live?: boolean } = {}) {
  const { store } = useSession();
  const [scenario, setScenario] = useDemoScenario(store?.id);
  const [source, setSource] = useDataSource(store?.id);
  const params = useSearchParams();
  const value = live && source === "live" ? "live" : scenario;
  // A merchant looking at their real store does not need a switch to a demo store. It stays for demos (?demo=1) and while a demo store is showing.
  if (live && source === "live" && params.get("demo") !== "1") return null;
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
