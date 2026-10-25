import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const mod = { exports: {} };
new Function(
  "exports",
  "module",
  ts.transpileModule(
    readFileSync("src/modules/inventory/inventory-report.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText,
)(mod.exports, mod);
const { stockProjection, inventoryReport, inventoryCsv } = mod.exports;
const settings = {
  inventoryRestockLeadTimeDays: 14,
  inventoryLowStockThreshold: 5,
};
const row = {
  inventoryItemId: "stock",
  product: { id: "p1", title: "Trail shoe", status: "ACTIVE" },
  variant: { title: "42", sku: "SHOE-42" },
  tracked: true,
  available: 16,
  incoming: 4,
  onHand: 18,
  committed: 2,
  unitsPerDay: 8,
  unitsSoldInWindow: 240,
  daysCover: 2,
  locations: [{ location: { id: "cairo" }, available: 5, incoming: 2 }],
};
test("reorder maths uses the lead time, sales pace and incoming stock with weighted quantities", () => {
  const result = stockProjection(row, settings);
  assert.equal(result.state, "risk");
  assert.equal(result.cover, 2);
  assert.equal(result.reorderIn, 0);
  assert.equal(result.reorderQuantity, 220);
  const longLead = stockProjection(
    { ...row, available: 500, daysCover: 62.5 },
    { ...settings, inventoryRestockLeadTimeDays: 60 },
  );
  assert.equal(longLead.reorderQuantity, 0);
  assert.equal(longLead.reorderIn, 2);
});
test("sold out, untracked, no recent sales and overstocked remain distinct", () => {
  assert.equal(
    stockProjection({ ...row, available: 0 }, settings).state,
    "soldout",
  );
  assert.equal(
    stockProjection({ ...row, tracked: false }, settings).state,
    "untracked",
  );
  assert.equal(
    stockProjection({ ...row, unitsPerDay: 0, daysCover: null }, settings)
      .state,
    "idle",
  );
  assert.equal(
    stockProjection(
      { ...row, available: 200, unitsPerDay: 1, daysCover: 200 },
      settings,
    ).state,
    "overstocked",
  );
  assert.equal(
    stockProjection(
      { ...row, available: 30, unitsPerDay: 1, daysCover: 30 },
      settings,
    ).state,
    "healthy",
  );
});
test("missing planning or unsupported stock forecasts never become invented reorder figures", () => {
  assert.equal(stockProjection(row, null).reorderQuantity, null);
  const result = stockProjection({ ...row, daysCover: null }, settings);
  assert.equal(result.cover, null);
  assert.equal(result.reorderIn, null);
  assert.equal(result.reorderQuantity, null);
  assert.equal(
    stockProjection({ ...row, unitsPerDay: undefined }, settings).velocity,
    null,
  );
});
test("warehouse filtering uses actual stock and withholds store-wide sales forecasts", () => {
  const result = stockProjection(row, settings, "cairo");
  assert.equal(result.available, 5);
  assert.equal(result.incoming, 2);
  assert.equal(result.cover, null);
  assert.equal(result.velocity, null);
  assert.equal(result.reorderQuantity, null);
  assert.equal(stockProjection(row, settings, "missing"), null);
});
test("catalog reports include later server pages before filters, counts and exports", async () => {
  const calls = [];
  const result = await inventoryReport(async (page) => {
    calls.push(page);
    return {
      pagination: { totalPages: 6, total: 6 },
      items: [{ ...row, inventoryItemId: `stock-${page}` }],
    };
  });
  assert.equal(result.items.length, 6);
  assert.deepEqual(calls, [1, 2, 3, 4, 5, 6]);
});
test("partial or changing inventory is rejected rather than advertised as a complete catalog", async () => {
  await assert.rejects(
    inventoryReport(async () => ({
      pagination: { totalPages: 2, total: 2 },
      items: [row],
    })),
    /Inventory changed/,
  );
  await assert.rejects(
    inventoryReport(async (page) => {
      if (page === 2) throw new Error("read failed");
      return { pagination: { totalPages: 2, total: 2 }, items: [row] };
    }),
    /read failed/,
  );
});
test("CSV preserves product information, quotes and missing forecasts without spreadsheet formula injection", () => {
  const csv = inventoryCsv([
    stockProjection(
      {
        ...row,
        product: { ...row.product, title: '=HYPERLINK("bad")' },
        variant: { ...row.variant, sku: "+FORMULA" },
        daysCover: null,
      },
      settings,
    ),
  ]);
  assert.ok(csv.includes('"\'=HYPERLINK(""bad"")"'));
  assert.ok(csv.includes('"\'+FORMULA"'));
  assert.ok(csv.includes('"Stockout in (days)"'));
  assert.ok(csv.includes('"", ""'.replace(" ", "")));
});
