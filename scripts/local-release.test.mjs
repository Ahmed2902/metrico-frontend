import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  CI_ENV, DEPLOY_SETTINGS, DEPLOY_STEPS, E2E_SPECS, GATE_TESTS, IMAGE_REPOSITORY, PUBLIC_BUILD, deployGate, imageRef, localDeployConfig, parseArgs, publicBuildEnv, releaseTag, requireSettings, verifySteps,
} from './local-release.mjs';

const sha = 'a'.repeat(40);
const other = 'b'.repeat(40);
const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
const publish = readFileSync('.github/workflows/container-images.yml', 'utf8');
const script = readFileSync('scripts/local-release.mjs', 'utf8');
const complete = { GHCR_USER: 'u', GHCR_TOKEN: 't', AZURE_RESOURCE_GROUP: 'rg', AZURE_CONTAINER_APP: 'metrico-frontend', NEXT_PUBLIC_SHOPIFY_API_KEY: 'key', NEXT_PUBLIC_SUPPORT_EMAIL: 'a@b.c' };

test('arguments: the three commands, --pr only for verify, and there is no flag that answers the prompt', () => {
  assert.deepEqual(parseArgs(['verify']), { command: 'verify', pr: null, report: false, skipInstall: false, skipAudit: false, skipContainer: false, allowDirty: false });
  assert.equal(parseArgs(['verify', '--pr', '242', '--report']).pr, 242);
  assert.equal(parseArgs(['verify', '--report']).report, true);
  assert.equal(parseArgs(['deploy']).command, 'deploy');
  assert.equal(parseArgs(['release']).command, 'release');
  assert.throws(() => parseArgs(['verify', '--pr']), /pull request number/);
  assert.throws(() => parseArgs(['verify', '--pr', 'abc']), /pull request number/);
  assert.throws(() => parseArgs(['verify', '--pr', '0']), /pull request number/);
  assert.throws(() => parseArgs(['deploy', '--pr', '5']), /only for verify/);
  assert.throws(() => parseArgs(['deploy', '--yes']), /Unknown option --yes/);
  assert.throws(() => parseArgs(['release', '--yes']), /Unknown option --yes/);
  assert.throws(() => parseArgs(['verify', '--yes']), /Unknown option --yes/);
  assert.throws(() => parseArgs(['ship']), /Use: verify, deploy or release/);
  assert.throws(() => parseArgs([]), /Use: verify, deploy or release/);
  assert.throws(() => parseArgs(['deploy', '--skip-audit']), /only for verify/);
  assert.throws(() => parseArgs(['release', '--allow-dirty']), /only for verify/);
});

test('the release tag is unique per commit and time, sortable, and needs the full sha', () => {
  const t = releaseTag(sha, new Date('2026-12-10T05:06:07Z'));
  assert.equal(t, `local-${'a'.repeat(12)}-20261210050607`);
  assert.notEqual(releaseTag(sha, new Date('2026-12-10T05:06:08Z')), t);
  assert.notEqual(releaseTag(other, new Date('2026-12-10T05:06:07Z')), t);
  assert.throws(() => releaseTag('abc123'), /full commit SHA/);
  assert.throws(() => releaseTag(sha.toUpperCase()), /full commit SHA/);
  assert.equal(imageRef(t), `ghcr.io/ahmed2902/metrico-frontend:${t}`);
  assert.equal(IMAGE_REPOSITORY, 'ghcr.io/ahmed2902/metrico-frontend');
});

test('settings: deploy needs the secrets, the Azure names and the required public values, and the message never contains a value', () => {
  assert.doesNotThrow(() => requireSettings(complete));
  for (const name of [...DEPLOY_SETTINGS, 'NEXT_PUBLIC_SHOPIFY_API_KEY', 'NEXT_PUBLIC_SUPPORT_EMAIL']) {
    const env = { ...complete }; delete env[name];
    assert.throws(() => requireSettings(env), new RegExp(`Missing in .env.release: .*${name}`), name);
  }
  assert.throws(() => requireSettings({ ...complete, NEXT_PUBLIC_SUPPORT_EMAIL: '   ' }), /NEXT_PUBLIC_SUPPORT_EMAIL/);
  assert.throws(() => requireSettings({ ...complete, AZURE_CONTAINER_APP: 'Bad--Name' }), /valid Container App name/);
  assert.throws(() => requireSettings({ ...complete, AZURE_RESOURCE_GROUP: 'x'.repeat(91) }), /valid resource group/);
  // Optional public values may be empty, like the publish workflow.
  assert.doesNotThrow(() => requireSettings({ ...complete, NEXT_PUBLIC_SHOPIFY_APP_STORE_URL: '', NEXT_PUBLIC_SENTRY_DSN: '' }));
  let message = '';
  try { requireSettings({ GHCR_TOKEN: 'super-secret-token-value' }); } catch (e) { message = e.message; }
  assert.ok(message.includes('GHCR_USER') && !message.includes('super-secret-token-value'));
  // Checking only (no deploy) does not need the registry or Azure.
  assert.doesNotThrow(() => requireSettings({ NEXT_PUBLIC_SHOPIFY_API_KEY: 'k', NEXT_PUBLIC_SUPPORT_EMAIL: 'e' }, { forDeploy: false }));
});

test('public build values: the publish workflow defaults, overridden by what is set, and the same names as the Dockerfile and the workflow', () => {
  const env = publicBuildEnv({ NEXT_PUBLIC_SHOPIFY_API_KEY: ' key ', NEXT_PUBLIC_API_URL: 'https://api.example' });
  assert.equal(env.NEXT_PUBLIC_SHOPIFY_API_KEY, 'key');
  assert.equal(env.NEXT_PUBLIC_API_URL, 'https://api.example');
  assert.equal(env.NEXT_PUBLIC_SITE_URL, 'https://metrico.live');
  assert.equal(env.NEXT_PUBLIC_APP_URL, 'https://app.metrico.live');
  assert.equal(env.NEXT_PUBLIC_ENABLE_TIKTOK, 'true');
  assert.equal(env.NEXT_PUBLIC_SENTRY_DSN, '');
  assert.equal(env.NEXT_PUBLIC_SHOPIFY_APP_STORE_URL, '');
  const names = PUBLIC_BUILD.map((i) => i.name).sort();
  const buildArgs = [...publish.matchAll(/^\s+(NEXT_PUBLIC_[A-Z_]+)=\$\{\{/gm)].map((m) => m[1]).sort();
  assert.deepEqual(names, buildArgs);
  const dockerArgs = [...readFileSync('Dockerfile', 'utf8').matchAll(/^ARG (NEXT_PUBLIC_[A-Z_]+)/gm)].map((m) => m[1]).sort();
  assert.deepEqual(names, dockerArgs);
  // The defaults match the workflow's `|| '...'` fallbacks.
  for (const item of PUBLIC_BUILD.filter((i) => i.fallback)) assert.ok(publish.includes(`${item.name}=\${{ vars.${item.name} || '${item.fallback}' }}`), item.name);
  // The workflow refuses a missing key and support email; so does this.
  assert.deepEqual(PUBLIC_BUILD.filter((i) => i.required).map((i) => i.name).sort(), ['NEXT_PUBLIC_SHOPIFY_API_KEY', 'NEXT_PUBLIC_SUPPORT_EMAIL']);
});

test('the deploy gate: a clean checkout of the latest main that passed verify here, nothing else', () => {
  const ok = { headSha: sha, originMainSha: sha, dirty: false, verified: { sha } };
  assert.equal(deployGate(ok), true);
  assert.throws(() => deployGate({ ...ok, dirty: true }), /uncommitted changes/);
  assert.throws(() => deployGate({ ...ok, originMainSha: other }), /not the latest origin\/main/);
  assert.throws(() => deployGate({ ...ok, verified: { sha: other } }), /not passed `verify`/);
  assert.throws(() => deployGate({ ...ok, verified: null }), /not passed `verify`/);
  assert.throws(() => deployGate({ ...ok, headSha: 'abc', originMainSha: 'abc', verified: { sha: 'abc' } }), /Cannot read the current commit/);
});

test('the Azure config has the shape scripts/deploy-azure.mjs expects, with a local revision suffix', () => {
  const tag = releaseTag(sha, new Date('2026-12-10T05:06:07Z'));
  const c = localDeployConfig({ sha, image: imageRef(tag), group: 'rg', app: 'metrico-frontend', tag });
  assert.deepEqual([c.service, c.port, c.path, c.status, c.sha, c.group, c.app], ['frontend', 3000, '/api/health', 'ok', sha, 'rg', 'metrico-frontend']);
  assert.equal(c.revision, `metrico-frontend--${tag}`);
  assert.equal(c.suffix, tag);
  assert.throws(() => localDeployConfig({ sha, image: imageRef('other'), group: 'rg', app: 'a', tag }), /published tag/);
  assert.throws(() => localDeployConfig({ sha: 'abc', image: imageRef(tag), group: 'rg', app: 'a', tag }), /full commit SHA/);
  // The same health bar as the deploy script.
  const deploy = readFileSync('scripts/deploy-azure.mjs', 'utf8');
  assert.ok(deploy.includes("port: 3000,\n    path: '/api/health',\n    status: 'ok',"));
});

test('verify runs the same steps, in the same order, as the pull request run of ci.yml', () => {
  const names = verifySteps().map((s) => s.name);
  assert.deepEqual(names, [
    'Install dependencies', 'Verify container publication gate', 'Audit production dependencies', 'Lint', 'Verify merchant contracts and retained compatibility', 'Typecheck', 'Build',
    'Prepare verified standalone server', 'Install Chromium', 'Verify restored UI and current integration flows on desktop and mobile', 'Test public-site audit failure cases', 'Verify standalone production container',
  ]);
  let from = 0;
  for (const name of names) {
    const at = ci.indexOf(`- name: ${name}`, from);
    assert.ok(at >= from, `ci.yml has the step "${name}" in this order`);
    from = at;
  }
});

test('the browser specs and projects are the ones CI runs', () => {
  const line = ci.split('\n').find((l) => l.includes('npx playwright test'));
  const inCi = line.trim().replace('npx playwright test ', '').split(/\s+/);
  const e2e = verifySteps().find((s) => s.name.startsWith('Verify restored UI')).run;
  assert.deepEqual(e2e.slice(3), inCi);
  assert.deepEqual(E2E_SPECS, inCi.filter((x) => x.endsWith('.spec.ts')));
  assert.ok(inCi.includes('--project=chromium') && inCi.includes('--project=mobile-chromium'));
  const gate = ci.split('\n').find((l) => l.includes('node --test scripts/require-main-ci.test.mjs'));
  assert.deepEqual(gate.trim().replace('run: node --test ', '').split(/\s+/), GATE_TESTS);
  for (const [name, value] of Object.entries(CI_ENV)) assert.ok(ci.includes(`${name}: ${name === 'NEXT_TELEMETRY_DISABLED' ? `"${value}"` : value}`), name);
  // CI does not run this script's own test; local verify does, so a pull request that only changes it adds no job.
  assert.ok(!ci.includes('local-release'));
});

test('skip options drop only what they name, and the container step is optional', () => {
  assert.ok(!verifySteps({ skipInstall: true }).some((s) => s.name === 'Install dependencies'));
  assert.ok(!verifySteps({ skipAudit: true }).some((s) => s.name === 'Audit production dependencies'));
  assert.ok(!verifySteps({ container: false }).some((s) => s.smoke));
  assert.equal(verifySteps().length - verifySteps({ skipInstall: true, skipAudit: true, container: false }).length, 3);
});

test('deploy order: settings, the current and new image, the typed sha, then build, push and deploy, then the rollback command', () => {
  assert.deepEqual(DEPLOY_STEPS, ['Require production public configuration', 'Show current and new image', 'Confirm by typing the short commit sha', 'Build the image', 'Log in to GHCR', 'Push the image', 'Deploy the image and verify the new revision', 'Print the rollback command']);
  assert.ok(DEPLOY_STEPS.indexOf('Confirm by typing the short commit sha') < DEPLOY_STEPS.indexOf('Build the image'));
  // The code follows the same order.
  const at = (text) => script.indexOf(text);
  assert.ok(at("requireSettings(env)") < at("await confirm(") && at("await confirm(") < at("'docker', ['build'") && at("'docker', ['build'") < at("'docker', ['push'") && at("'docker', ['push'") < at('await deployAzure('));
  assert.ok(at('deployGate(') < at('await confirm('));
});

test('nothing here can skip the prompt or merge: no --yes, no pr merge, build values passed by name', () => {
  assert.ok(!/--yes|options\.yes|opts\.yes/.test(script));
  assert.ok(!/pr', 'merge|merge\b.*--squash|gh pr/.test(script));
  assert.ok(script.includes("['--build-arg', name]"));
  assert.ok(!/--build-arg', `/.test(script));
  const docs = readFileSync('docs/LOCAL_RELEASE.md', 'utf8');
  assert.ok(!docs.includes('--yes'));
  assert.ok(/NOT run end to end/i.test(docs));
});

test('the env example lists every setting by name with no values', () => {
  const lines = readFileSync('deploy/local-release.env.example', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l));
  const names = lines.map((l) => l.split('=')[0]).sort();
  assert.deepEqual(names, [...DEPLOY_SETTINGS, ...PUBLIC_BUILD.map((i) => i.name)].sort());
  for (const l of lines) assert.equal(l.split('=')[1], '', l);
  const ignore = readFileSync('.gitignore', 'utf8');
  assert.ok(ignore.includes('.env.release') && ignore.includes('.local-release/'));
});

test('the npm aliases point at the script', () => {
  const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
  assert.equal(scripts['release:verify'], 'node scripts/local-release.mjs verify');
  assert.equal(scripts['release:deploy'], 'node scripts/local-release.mjs deploy');
  assert.equal(scripts['release:local'], 'node scripts/local-release.mjs release');
});
