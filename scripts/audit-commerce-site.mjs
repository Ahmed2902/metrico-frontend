import fs from 'node:fs';
import assert from 'node:assert/strict';
const root = '.next/server/app';
for(const route of ['index','features','integrations','pricing','faq','docs']) {
 const file = `${root}/${route}.html`;
 assert.ok(fs.existsSync(file), `Missing built ${route}`);
 const html=fs.readFileSync(file,'utf8');
 assert.match(html,/<h1[\s>]/,`${route} needs a heading`);
 assert.match(html,/name="description"/,`${route} needs a description`);
 assert.doesNotMatch(html,/Consented server-side shopping events|All supported ad channels|Server-side purchase delivery|Choose the paid channels/,`${route} advertises retired functionality`);
}
console.log('Built Shopify-only marketing routes passed.');
