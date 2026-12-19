"use client";

import { clearApiClientReadState } from "@/shared/lib/api";
import { setDemoDataOn } from "@/shared/lib/demo-guard";
import { useSession } from "@/modules/session/SessionProvider";
import { DATA_CHOICES, useDataChoice, type DataChoice } from "./scenario";
import { useDemoAllowed } from "./dev-store";

// The option values are the names the rest of the app already uses for the three views of the data.
const VALUE: Record<DataChoice, string> = { "demo-no-courier": "no-courier", "demo-courier": "bosta", real: "live" };
const CHOICE: Record<string, DataChoice> = { "no-courier": "demo-no-courier", bosta: "demo-courier", live: "real" };

/** The one data switch, in the app header: demo data with no courier, demo data with a courier, or real data. Switching is immediate and clears what was cached. A visible Demo label stays on while a demo choice is active. */
export function DataSourceMenu() {
  const { store } = useSession();
  const [choice, setChoice] = useDataChoice(store?.id);
  const allowed = useDemoAllowed(store?.id);
  const demo = choice !== "real";
  // While a demo choice is on, writes to the store are refused before they are sent (see demo-guard).
  setDemoDataOn(demo);
  // Real stores have no demo switch: only development stores can look at demo data.
  if (!store || !allowed) return null;
  return (
    <div className="mx-data-menu" data-testid="data-source-menu" data-choice={choice}>
      {demo ? <span className="mx-demo-label" data-testid="demo-label" title="You are looking at simulated data. Nothing here is your store.">Demo</span> : null}
      <label className="mx-data-select">
        <span className="mx-visually-hidden">Data shown</span>
        <select aria-label="Data shown" value={VALUE[choice]} onChange={(e) => { clearApiClientReadState(); setChoice(CHOICE[e.target.value] ?? "real"); }}>
          {DATA_CHOICES.map((c) => <option key={c.id} value={VALUE[c.id]}>{c.label}</option>)}
        </select>
      </label>
    </div>
  );
}

/** On a phone the header has no room for the Demo label, so a thin strip above the page says it. Hidden on wider screens, where the header label shows. */
export function DemoBanner() {
  const { store } = useSession();
  const [choice] = useDataChoice(store?.id);
  const allowed = useDemoAllowed(store?.id);
  if (!store || !allowed || choice === "real") return null;
  return <p className="mx-demo-banner" data-testid="demo-banner" role="status"><span className="mx-demo-label">Demo</span> Simulated data. Nothing here is your store.</p>;
}
