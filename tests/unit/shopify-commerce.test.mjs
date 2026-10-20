import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const read = p => readFileSync(new URL('../../'+p, import.meta.url), 'utf8');
test('native marketing, Make reports and commerce features coexist in navigation', () => {
 const nav = read('src/modules/shell/navigation.ts');
 for (const label of ['Marketing','Product × Ads','Mappings','Make reports','Weekly briefs','Refunds']) assert.ok(nav.includes(label), label);
 assert.match(read('src/shared/config/features.ts'), /NEXT_PUBLIC_ENABLE_TIKTOK/);
 assert.match(read('src/shared/config/features.ts'), /NEXT_PUBLIC_ENABLE_GOOGLE_ADS === "true"/);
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
