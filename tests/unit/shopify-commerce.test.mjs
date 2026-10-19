import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const read = p => readFileSync(new URL('../../'+p, import.meta.url), 'utf8');
test('merchant navigation and launch policy have no advertising setup', () => {
 const nav = read('src/modules/shell/navigation.ts');
 assert.doesNotMatch(nav, /label: "Marketing"|label: "Product × Ads"|label: "Mappings"/);
 assert.match(read('src/shared/config/features.ts'), /tiktok: false/);
 assert.match(read('src/shared/config/features.ts'), /googleAds: false/);
});
test('public product explains all six analyses without requiring manual input', () => {
 const source = read('src/modules/commerce/CommerceMarketing.tsx');
 for(const feature of ['sales drop','missing sizes','refund pressure','discount dependency','useful pairing','stock movement'])assert.ok(source.includes(feature),feature);
 assert.ok(source.includes('No spreadsheets. No supplier setup. No advertising accounts.'));
 assert.ok(source.includes('Illustrative example'));
});
test('active merchant routes use the same commerce workspace', () => {
 for(const route of ['overview','intelligence','inventory','analytics/refunds','analytics/discounts','intelligence/opportunities','reports'])assert.match(read(`src/app/app/${route}/page.tsx`),/CommerceWorkspace/);
});
