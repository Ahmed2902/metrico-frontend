import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(() => ({}), m, m.exports); return m.exports; };
const { TOOLS, missingFields } = load('src/modules/marketing-site/search-tools.ts');
const { calculate } = load('src/modules/marketing-site/profit-calculator.ts');
const { SEARCH_PAGES } = load('src/modules/marketing-site/search-pages.copy.ts');
const example = (id, over = {}) => ({ ...Object.fromEntries(TOOLS[id].fields.map((f) => [f.key, Number(f.example)])), ...over });
const run = (id, over) => { const { figures, warning } = TOOLS[id].compute(example(id, over)); return { warning, ...Object.fromEntries(figures.map((f) => [f.key, f.value])) }; };

test('break-even: the example from the page, and the same answer as the full profit calculator', () => {
  assert.deepEqual(run('break-even-roas-calculator'), { warning: undefined, platform: 3, breakEven: 2.4, maxCost: 200, goalRoas: 3.95 });
  const full = calculate({ price: 600, productCost: 220, shippingCost: 65, shippingCharged: 50, paymentFee: 10, otherCost: 15, deliveryRate: 80, returnFee: 40, adCost: null }).result;
  const small = run('break-even-roas-calculator', { costs: 600 - full.perDelivered, goal: null });
  assert.deepEqual([small.breakEven, small.platform, small.maxCost], [full.breakEvenRoas, full.platformRoas, full.perPlaced]);
  assert.equal('goalRoas' in small, false);
});

test('break-even: no margin and a goal out of reach give no ROAS, with the reason', () => {
  const none = run('break-even-roas-calculator', { costs: 600 });
  assert.deepEqual([none.breakEven, none.platform, none.maxCost, none.warning], [null, null, null, 'noMargin']);
  const goal = run('break-even-roas-calculator', { goal: 60 });
  assert.deepEqual([goal.breakEven, goal.goalRoas, goal.warning], [2.4, null, 'goalTooHigh']);
});

test('refused parcels: product cost counts only for what comes back unsellable, and savings never pass the whole loss', () => {
  const r = run('refused-parcel-cost-calculator');
  assert.deepEqual([r.each, r.month, r.perDelivered, r.saved], [119.6, 11960, 29.9, 2990]);
  assert.equal(run('refused-parcel-cost-calculator', { damaged: null }).each, 113);
  const low = run('refused-parcel-cost-calculator', { refused: 2 });
  assert.equal(low.saved, low.month);
  assert.equal(run('refused-parcel-cost-calculator', { refused: 100 }).perDelivered, null);
});

test("reorder point is the server's: units a day times lead time plus safety days, rounded up", () => {
  assert.deepEqual(run('reorder-point-calculator'), { point: 49, cover: 17.2, left: 0, daily: 2.3, warning: 'reorderNow' });
  assert.equal(run('reorder-point-calculator', { sold: 28, lead: 14, safety: 7 }).point, 21, 'an exact number is not rounded up by one');
  assert.deepEqual([run('reorder-point-calculator', { incoming: 30 }).left, run('reorder-point-calculator', { incoming: 30 }).warning], [9, undefined]);
});

test('needed boxes, limits and zeros stop a result; optional ones do not', () => {
  assert.deepEqual(missingFields('break-even-roas-calculator', example('break-even-roas-calculator', { price: 0, delivered: 120, goal: null })), ['price', 'delivered']);
  assert.deepEqual(missingFields('refused-parcel-cost-calculator', example('refused-parcel-cost-calculator', { returnFee: null, packaging: null })), ['returnFee']);
  assert.deepEqual(missingFields('reorder-point-calculator', example('reorder-point-calculator', { sold: 0, safety: 0, stock: 0 })), ['sold']);
});

test('every page has both languages with the same parts, and search texts of a usable length', () => {
  for (const [slug, page] of Object.entries(SEARCH_PAGES)) {
    assert.equal(page.en.sections.length, page.ar.sections.length, slug);
    page.en.sections.forEach((s, i) => assert.deepEqual([s.p.length, s.list?.length, s.table?.rows.map((r) => r[1])], [page.ar.sections[i].p.length, page.ar.sections[i].list?.length, page.ar.sections[i].table?.rows.map((r) => r[1])], `${slug} ${s.h}`));
    for (const c of [page.en, page.ar]) {
      assert.ok(c.metaTitle.length <= 62, `${slug}: ${c.metaTitle.length}`);
      assert.ok(c.description.length >= 80 && c.description.length <= 165, `${slug}: ${c.description.length}`);
      if (slug in TOOLS) for (const f of TOOLS[slug].fields) assert.ok(c.tool.fields[f.key].label, `${slug} ${f.key}`);
    }
  }
});

test("a guide's example adds up", () => {
  const rows = SEARCH_PAGES['cash-on-delivery-profit'].en.sections.find((s) => s.table).table.rows.map(([, v]) => Number(v.replace(/,/g, '').replace('−', '-')));
  assert.equal(rows.slice(0, -1).reduce((a, b) => a + b, 0), rows.at(-1));
});
