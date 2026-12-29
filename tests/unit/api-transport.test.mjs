import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function load(file, imports = {}, globals = {}) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const fixtureModule = { exports: {} };
  new Function("require", "module", "exports", ...Object.keys(globals), compiled)(
    (id) => {
      assert.ok(id in imports, `Unexpected import: ${id}`);
      return imports[id];
    }, fixtureModule, fixtureModule.exports, ...Object.values(globals),
  );
  return fixtureModule.exports;
}

const moneyAccessStub = { RESTRICTED_TEXT: "Not available for your role", MONEY_ROUTE: /\/v1\/stores\/[^/]+\/(?:business-performance|ads|creatives|geo|advertising\/reconciliation|costs|inventory\/valuation)(?:[/?]|$)/, marked: 0, markMoneyRestricted() { moneyAccessStub.marked += 1; }, moneyAllowed: () => true, withoutEmptyDates: load("../../src/shared/lib/money-access.ts").withoutEmptyDates };
const demoGuard = (() => { const m = { exports: {} }; new Function("module", "exports", ts.transpileModule(readFileSync(new URL("../../src/shared/lib/demo-guard.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports); return m.exports; })();
const plainMessages = load("../../src/shared/lib/plain-message.ts");
function transport(fetch) {
  const requests = [];
  const apiModule = load("../../src/shared/lib/api-core.ts", {
    "./api-url": { apiRequestUrl: (path) => `/api/backend${path}` },
    "./money-access": moneyAccessStub,
    "./demo-guard": demoGuard,
    "./plain-message": plainMessages,
  }, {
    fetch: async (...args) => { requests.push(args); return fetch(...args); },
    setTimeout: (done) => { done(); },
  });
  return { ...apiModule, requests };
}

test("browser app requests use the same origin while OAuth links retain the public backend", () => {
  const urls = load("../../src/shared/lib/api-url.ts", {}, {
    window: {},
    process: { env: { NEXT_PUBLIC_API_URL: "https://api.metrico.live", NODE_ENV: "production" } },
  });
  assert.equal(urls.apiRequestUrl("/v1/integrations/shopify/session/bootstrap"), "/api/backend/v1/integrations/shopify/session/bootstrap");
  assert.equal(urls.apiRequestUrl("/v1/stores/store/analytics?days=30"), "/api/backend/v1/stores/store/analytics?days=30");
  assert.equal(urls.apiUrl("/v1/auth/google/start"), "https://api.metrico.live/v1/auth/google/start");
  assert.equal(urls.apiRequestUrl("/oauth/authorization-requests/test/result"), "https://api.metrico.live/oauth/authorization-requests/test/result");
});

test("server reads and the Next rewrite target use deployment configuration", async () => {
  const urls = load("../../src/shared/lib/api-url.ts", {}, {
    window: undefined,
    process: { env: { NEXT_PUBLIC_API_URL: "https://api.metrico.live", NODE_ENV: "production" } },
  });
  assert.equal(urls.apiRequestUrl("/v1/stores"), "https://api.metrico.live/v1/stores");
  const { default: config } = load("../../next.config.ts", {
    "@sentry/nextjs/config": { withSentryConfig: (config) => config },
    "./src/shared/lib/api-url": urls,
  });
  assert.deepEqual(await config.rewrites(), [{
    source: "/api/backend/v1/:path*",
    destination: "https://api.metrico.live/v1/:path*",
  }]);
});

test("session bootstrap recovers from a transient network failure and preserves the Shopify token", async () => {
  let count = 0;
  const api = transport(async () => {
    if (++count === 1) throw new TypeError("Failed to fetch");
    return Response.json({ store: { id: "store" } });
  });
  assert.deepEqual(await api.sendRequest("/v1/integrations/shopify/session/bootstrap", { method: "POST" }, "shopify-token"), { store: { id: "store" } });
  assert.equal(api.requests.length, 2);
  for (const [url, request] of api.requests) {
    assert.equal(url, "/api/backend/v1/integrations/shopify/session/bootstrap");
    assert.equal(request.headers.get("Authorization"), "Bearer shopify-token");
    assert.equal(request.credentials, "omit");
  }
});

test("demo reads preserve their isolation header through a rollout retry", async () => {
  let count = 0;
  const api = transport(async () => ++count === 1 ? new Response(null, { status: 503 }) : Response.json({ dataMode: { mode: "DEMO", simulated: true, readOnly: true } }));
  await api.sendRequest("/v1/stores/store/analytics/dashboard", { headers: { "X-Metrico-Data-Mode": "demo" } }, "token");
  assert.equal(api.requests.length, 2);
  assert.ok(api.requests.every(([, request]) => request.headers.get("X-Metrico-Data-Mode") === "demo"));
});

test("an invalid Shopify session remains an auth error with its retry signal", async () => {
  const api = transport(async () => Response.json({ error: { code: "INVALID_SESSION", message: "Expired session" } }, { status: 401, headers: { "X-Shopify-Retry-Invalid-Session-Request": "1" } }));
  await assert.rejects(api.sendRequest("/v1/stores"), (error) => error instanceof api.ApiRequestError && error.status === 401 && error.shopifySessionRetry);
  assert.equal(api.requests.length, 1);
});

test("a provider test event is never resent after an ambiguous network failure", async () => {
  const api = transport(async () => { throw new TypeError("Failed to fetch"); });
  await assert.rejects(api.sendRequest("/v1/stores/store/conversion-delivery/destinations/test", { method: "POST", body: JSON.stringify({ testEventCode: "TEST" }) }), (e) => /could not be reached/.test(e.message) && !/fetch/i.test(e.message));
  assert.equal(api.requests.length, 1);
});

test("aborted reads issue no requests and rollout retries have a fixed bound", async () => {
  const controller = new AbortController();
  controller.abort();
  const api = transport(async () => new Response(null, { status: 502 }));
  await assert.rejects(api.sendRequest("/v1/stores", { signal: controller.signal }), { name: "AbortError" });
  assert.equal(api.requests.length, 0);
  await assert.rejects(api.sendRequest("/v1/stores"), (error) => error.status === 502);
  assert.equal(api.requests.length, 3);
});

test("a 403 on a money route reads as Not available for your role, and the money-restricted header is remembered", async () => {
  const forbidden = () => ({ ok: false, status: 403, headers: new Headers(), json: async () => ({ message: "Forbidden", code: "FORBIDDEN" }) });
  const t = transport(async () => forbidden());
  await assert.rejects(() => t.sendRequest("/v1/stores/s1/business-performance/money"), (e) => e.message === "Not available for your role" && e.code === "MONEY_RESTRICTED" && e.status === 403);
  // A 403 elsewhere keeps the server's own message.
  await assert.rejects(() => t.sendRequest("/v1/stores/s1/team"), (e) => e.message === "Forbidden" && e.code === "FORBIDDEN");
  const before = moneyAccessStub.marked;
  const ok = transport(async () => ({ ok: true, status: 200, headers: new Headers({ "X-Metrico-Money-Restricted": "1" }), json: async () => ({ ok: true }) }));
  await ok.sendRequest("/v1/stores/s1/orders");
  assert.equal(moneyAccessStub.marked, before + 1);
});

test("while demo data is on, writes to a store are refused before they are sent; reads and sign-in are not", async () => {
  let sent = 0;
  const t = transport(async () => { sent += 1; return { ok: true, status: 200, headers: new Headers(), json: async () => ({ ok: true }) }; });
  demoGuard.setDemoDataOn(true);
  try {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      await assert.rejects(() => t.sendRequest("/v1/stores/s1/team/members/u1", { method }), (e) => e.code === "DEMO_DATA_READ_ONLY" && /demo data/i.test(e.message));
    }
    assert.equal(sent, 0);
    await t.sendRequest("/v1/stores/s1/orders");
    await t.sendRequest("/v1/integrations/shopify/session/bootstrap", { method: "POST" });
    assert.equal(sent, 2);
  } finally { demoGuard.setDemoDataOn(false); }
  await t.sendRequest("/v1/stores/s1/team/members/u1", { method: "PATCH", body: "{}" });
  assert.equal(sent, 3);
});

test("a failed request always reads as a sentence: no code, path or bare status, and the code stays on the error", async () => {
  const fail = async (status, body) => {
    const t = transport(async () => new Response(body === null ? "<html>" : JSON.stringify(body), { status }));
    return t.sendRequest("/v1/stores/s1/team", { method: "POST", body: "{}" }).then(() => assert.fail("should fail"), (e) => e);
  };
  const cases = [
    [500, { message: "INTERNAL_ERROR", code: "INTERNAL_ERROR" }, /^Something went wrong on our side/, false],
    [500, null, /^Something went wrong on our side/, false],
    [404, { message: "No handler for GET /v1/stores/s1/team" }, /^This could not be found\.$/, false],
    [429, {}, /^Too many requests/, false],
    [422, { message: "Choose an ad account first. (AD_ACCOUNT_REQUIRED)", code: "AD_ACCOUNT_REQUIRED" }, /^Choose an ad account first\.$/, true],
    [422, { error: { message: "Add a cost (COGS) first.", code: "COST_MISSING" } }, /^Add a cost \(COGS\) first\.$/, true],
  ];
  for (const [status, body, text, written] of cases) {
    const e = await fail(status, body);
    assert.match(e.message, text);
    assert.equal(e.serverMessage, written);
    assert.equal(e.status, status);
  }
  assert.equal((await fail(422, { message: "X_Y", code: "X_Y" })).code, "X_Y");
});

test("a stored reason loses its code and keeps its sentence", () => {
  assert.equal(plainMessages.plainMessage("EMAIL_DELIVERY_FAILED: Email delivery failed", "x"), "Email delivery failed");
  assert.equal(plainMessages.plainMessage("EMAIL_DELIVERY_FAILED", "x"), "x");
});
