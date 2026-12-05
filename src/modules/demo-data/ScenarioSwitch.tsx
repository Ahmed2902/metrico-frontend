"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { SCENARIOS, type Scenario } from "./types";
import { useDemoScenario } from "./scenario";

/** Switch the demo store between "no courier" and "Bosta". Shown wherever demo data is shown. */
export function ScenarioSwitch() {
  const { store } = useSession();
  const [scenario, setScenario] = useDemoScenario(store?.id);
  return (
    <label className="mx-filter-field" data-testid="scenario-switch">
      <span>Demo store</span>
      <select aria-label="Demo scenario" value={scenario} onChange={(event) => setScenario(event.target.value as Scenario)}>
        {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
    </label>
  );
}
