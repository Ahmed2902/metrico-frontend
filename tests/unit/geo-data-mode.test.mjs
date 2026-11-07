import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
function workspace({ mode, path }) {
  const source = readFileSync(new URL("../../src/modules/demo/DemoDataWorkspace.tsx", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  const mocks = {
    react: { ...React, useSyncExternalStore: (_subscribe, snapshot) => snapshot() },
    "next/navigation": { usePathname: () => path, useRouter: () => ({ replace() {} }), useSearchParams: () => new URLSearchParams() },
    "@/modules/session/SessionProvider": { useSession: () => ({ store: { id: "store-a" } }) },
    "@/shared/hooks/useApiResource": { useApiResource: () => ({ data: { available: true } }) },
    "@/shared/lib/api": { api() {}, clearApiClientReadState() {} },
    "./demo-mode": { dataMode: () => mode, saveDataMode() {}, subscribeDataMode() {} },
    "./DemoDataContext": { DemoDataContext: React.createContext(null) },
    "./demo-data.css": {},
  };
  const mod = { exports: {} };
  new Function("require", "module", "exports", code)((id) => Object.hasOwn(mocks, id) ? mocks[id] : require(id), mod, mod.exports);
  let reads = 0;
  function Report() { reads += 1; return React.createElement("p", {}, "Live report content"); }
  const html = renderToStaticMarkup(React.createElement(mod.exports.DemoDataWorkspace, {}, React.createElement(Report)));
  return { html, reads };
}

test("AI Discovery never mounts the live report beneath the Demo banner", () => {
  const { html, reads } = workspace({ mode: "demo", path: "/app/geo" });
  assert.equal(reads, 0);
  assert.ok(!html.includes("Live report content"));
  assert.match(html, /AI Discovery uses live store data/);
  assert.match(html, /Switch to Live Data/);
});
test("AI Discovery renders in Live and prevents switching this report to Demo", () => {
  const { html, reads } = workspace({ mode: "live", path: "/app/geo" });
  assert.equal(reads, 1);
  assert.match(html, /Live report content/);
  assert.match(html.match(/<button[^>]*>Demo Data<\/button>/)[0], /disabled/);
});
test("the live-only GEO boundary preserves supported demo reports and existing account gates", () => {
  for (const path of ["/app/overview", "/app/ads/campaigns"]) {
    assert.equal(workspace({ mode: "demo", path }).reads, 1);
  }
  for (const path of ["/app/geo/details", "/app/integrations", "/app/billing"]) {
    assert.equal(workspace({ mode: "demo", path }).reads, 0);
  }
});
