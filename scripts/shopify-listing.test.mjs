import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { parseShopifyListing } from "../src/shared/config/shopify-listing.mjs";

const fixture = "https://apps.shopify.com/metrico-listing-fixture";
test("accepts a specific HTTPS Shopify listing, including campaign parameters", () => {
  assert.equal(parseShopifyListing(fixture), fixture);
  assert.equal(parseShopifyListing(`${fixture}?utm_source=metrico`), `${fixture}?utm_source=metrico`);
});
test("rejects missing, unsafe and generic destinations", () => {
  for (const value of [undefined, "", "javascript:alert(1)", "https://apps.shopify.com", "http://apps.shopify.com/metrico", "https://apps.shopify.com.evil.example/metrico", "https://other.example/metrico", "https://user:password@apps.shopify.com/metrico", "https://apps.shopify.com:444/metrico", "https://apps.shopify.com/search", "https://apps.shopify.com/categories", "https://apps.shopify.com/collections/analytics"]) {
    assert.equal(parseShopifyListing(value), null);
  }
});
test("publishes before listing approval, but rejects malformed configured listing URLs", () => {
  for (const [value, success] of [["", true], ["   ", true], ["https://apps.shopify.com", false], ["https://apps.shopify.com/search", false], ["https://evil.example/metrico", false], [fixture, true]]) {
    const result = spawnSync(process.execPath, [new URL("./require-shopify-listing.mjs", import.meta.url).pathname], {
      env: { ...process.env, NEXT_PUBLIC_SHOPIFY_APP_STORE_URL: value }, encoding: "utf8"
    });
    assert.equal(result.status === 0, success, `listing=${value}: ${result.stderr}`);
  }
});
