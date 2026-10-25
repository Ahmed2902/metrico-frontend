import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function fixture(idToken, timeoutImmediately = false) {
  const bridge = { idToken };
  const window = {
    shopify: bridge,
    setTimeout: (callback, ms) =>
      setTimeout(callback, timeoutImmediately || ms !== 10_000 ? 0 : ms),
    clearTimeout,
  };
  const code = ts.transpileModule(
    readFileSync("src/modules/shopify/shopify-app.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const mod = { exports: {} };
  new Function("module", "exports", "window", code)(mod, mod.exports, window);
  return { ...mod.exports, bridge };
}

test("parallel API reads share token acquisition but later reads request a fresh token", async () => {
  let calls = 0;
  let release;
  const app = fixture(() => {
    calls++;
    return new Promise((resolve) => {
      release = resolve;
    });
  });
  const pending = Array.from({ length: 20 }, () => app.getShopifyIdToken());
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls, 1);
  release("first-token");
  assert.deepEqual(await Promise.all(pending), Array(20).fill("first-token"));
  app.bridge.idToken = async () => {
    calls++;
    return "fresh-token";
  };
  assert.equal(await app.getShopifyIdToken(), "fresh-token");
  assert.equal(calls, 2);
});

test("temporary idToken unavailable errors recover in one shared bounded retry sequence", async () => {
  let calls = 0;
  const app = fixture(async () => {
    if (++calls < 3) throw new Error("idToken unavailable");
    return "recovered-token";
  });
  assert.deepEqual(
    await Promise.all(
      Array.from({ length: 10 }, () => app.getShopifyIdToken()),
    ),
    Array(10).fill("recovered-token"),
  );
  assert.equal(calls, 3);
});

test("a failed token acquisition is cleared so Retry can recover after Shopify reconnects", async () => {
  let calls = 0;
  const app = fixture(async () => {
    calls++;
    throw new Error("idToken unavailable");
  });
  await assert.rejects(
    app.getShopifyIdToken(),
    /Reopen Metrico from Shopify Admin/,
  );
  assert.equal(calls, 3);
  app.bridge.idToken = async () => "new-session-token";
  assert.equal(await app.getShopifyIdToken(), "new-session-token");
});

test("configuration and permission errors are preserved and are not retried", async () => {
  let calls = 0;
  const error = new Error("Invalid app configuration");
  const app = fixture(async () => {
    calls++;
    throw error;
  });
  await assert.rejects(app.getShopifyIdToken(), (actual) => actual === error);
  assert.equal(calls, 1);
});

for (const invalid of [undefined, "", "   ", null]) {
  test(`invalid token ${JSON.stringify(invalid)} is never returned to the API client`, async () => {
    const app = fixture(async () => invalid);
    await assert.rejects(
      app.getShopifyIdToken(),
      /Your Shopify session could not be refreshed/,
    );
  });
}

test("an unresponsive Shopify host has a bounded wait and a useful recovery message", async () => {
  let calls = 0;
  const app = fixture(() => {
    calls++;
    return new Promise(() => {});
  }, true);
  await assert.rejects(
    app.getShopifyIdToken(),
    /Reopen Metrico from Shopify Admin/,
  );
  assert.equal(calls, 1);
});
