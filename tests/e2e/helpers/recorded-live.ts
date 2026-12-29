import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Request } from "@playwright/test";
import { demoServerAnswer } from "./demo-server";
import { testStore, type MockApiOverrides } from "./mock-api";

/* A backend's recorded answers served as the store's real data.
   thinStore: a new store as a local backend answered it: 2 orders, a cost on 1 of 3 order lines, no fee for the gateway "manual", Meta and TikTok connected with no campaigns, no courier.
   fullStore: the recorded demo store, without the mark that says it is a demo. */
const scope = `/v1/stores/${testStore.id}`;
type Answers = Record<string, unknown>;
const read = (file: string) => JSON.parse(readFileSync(join(__dirname, "..", "fixtures", file), "utf8")) as Answers;
const paths = (all: Answers) => [...new Set(Object.keys(all).map((k) => k.split(/[?~]/)[0]!))];
const store = (over: object) => ({ "GET /v1/stores": { json: { stores: [{ ...testStore, metaConnection: { status: "ACTIVE" }, tiktokConnection: { status: "ACTIVE" }, ...over }] } } });

export function thinStore(): MockApiOverrides {
  const all = read("thin-store.json");
  const answer = (path: string) => (r: Request) => {
    const query = [...new URL(r.url()).searchParams].filter(([k]) => !["from", "to", "days"].includes(k)).map(([k, v]) => `${k}=${v}`).sort().join("&");
    return { json: all[`${path}?${query}`] ?? all[path] };
  };
  return { ...store({ googleAdsConnection: null }), ...Object.fromEntries(paths(all).map((p) => [`GET ${scope}${p}`, answer(p)])) } as MockApiOverrides;
}

export function fullStore(): MockApiOverrides {
  const plain = (body: unknown) => {
    const { dataMode, ...rest } = body as { dataMode?: { responseShape?: string }; items?: unknown };
    return dataMode?.responseShape === "ARRAY" ? rest.items : rest;
  };
  const answer = (r: Request) => ({ json: plain(demoServerAnswer(new URL(r.url().replace("/api/backend/", "/"))).json) });
  return { ...store({ currencyCode: "EGP", googleAdsConnection: { status: "ACTIVE" } }), ...Object.fromEntries(paths(read("demo-server/no-courier.json")).filter((p) => !p.startsWith("/integrations/")).map((p) => [`GET ${scope}${p}`, answer])) } as MockApiOverrides;
}
