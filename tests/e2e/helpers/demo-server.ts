import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/* The server's own demo store, as it answered on a local backend: one file for each scenario, by path. A test on demo data reads these through the same screens as real data. To record them again
   run scripts/record-demo-server.mjs against a backend. */
type Recorded = Record<string, unknown>;
const files = new Map<string, Recorded>();
function recorded(scenario: string): Recorded {
  const known = files.get(scenario);
  if (known) return known;
  const path = join(__dirname, "..", "fixtures", "demo-server", `${scenario}.json`);
  const next = existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Recorded) : {};
  files.set(scenario, next);
  return next;
}
export function demoServerAnswer(url: URL, scenario = "no-courier"): { status?: number; json: unknown } {
  const path = url.pathname.replace(/^\/v1\/stores\/[^/]+/, "");
  const all = recorded(scenario);
  // The most exact recording wins: for as many days, then with this query, then the path alone.
  const query = [...url.searchParams].filter(([k]) => !["from", "to", "days"].includes(k)).map(([k, v]) => `${k}=${v}`).sort().join("&");
  const [from, to] = ["from", "to"].map((k) => Date.parse(url.searchParams.get(k) ?? "")) as [number, number];
  const length = Number.isNaN(from) || Number.isNaN(to) ? 30 : Math.round((to - from) / 86_400_000) + 1;
  const json = (length !== 30 ? all[`${path}~${length}`] : undefined) ?? all[`${path}?${query}`] ?? all[path];
  if (json !== undefined) return { json };
  return { status: 409, json: { code: "DEMO_UNSUPPORTED_SURFACE", message: "This page uses live account settings. Switch to Live Data to continue." } };
}
