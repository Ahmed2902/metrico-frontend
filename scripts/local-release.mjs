#!/usr/bin/env node
/**
 * Local release: the frontend CI checks and the Azure deploy, run from your own computer.
 *
 *   node scripts/local-release.mjs verify [--pr 242] [--report]
 *   node scripts/local-release.mjs deploy
 *   node scripts/local-release.mjs release        (fetch main, verify it, then deploy it)
 *
 * It exists for when GitHub Actions cannot run (no minutes, failed payment). It never merges a pull request.
 * Settings come from `.env.release` (gitignored); copy `deploy/local-release.env.example` to start.
 * Deploying always asks you to type the short commit sha. There is no flag that skips that.
 * See docs/LOCAL_RELEASE.md.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, existsSync, readFileSync, writeFileSync, rmSync, cpSync, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { azureCommand, azurePatchCommand, deployAzure } from './deploy-azure.mjs';

export const REPOSITORY = 'Ahmed2902/metrico-frontend';
export const IMAGE_REPOSITORY = 'ghcr.io/ahmed2902/metrico-frontend';
export const VERIFIED_FILE = '.local-release/verified.json';
const SMOKE_CONTAINER = 'metrico-frontend-smoke';
const SMOKE_PORT = 3002;

// What the frontend is deployed with: the same bar as scripts/deploy-azure.mjs (port, health path and the status it answers).
export const SERVICE = Object.freeze({ port: 3000, path: '/api/health', status: 'ok', image: IMAGE_REPOSITORY, repository: REPOSITORY });

/** The container publication gate tests CI runs, in `.github/workflows/ci.yml`. This script's own test is added for local use only: CI does not run it. */
export const GATE_TESTS = ['scripts/require-main-ci.test.mjs', 'scripts/deploy-azure.test.mjs', 'scripts/shopify-listing.test.mjs'];
/** The browser specs CI runs on desktop and mobile. Keep in step with ci.yml (a test below reads the workflow and fails if they drift). */
export const E2E_SPECS = [
  'tests/e2e/app-store-billing.spec.ts', 'tests/e2e/demo-data.spec.ts', 'tests/e2e/approved-workspaces.spec.ts', 
  'tests/e2e/merchant-tracking-pages.spec.ts', 'tests/e2e/native-meta.spec.ts', 'tests/e2e/restored-ui.spec.ts',
  'tests/e2e/commerce-navigation-dedup.spec.ts', 
  
  'tests/e2e/real-as-demo.spec.ts', 'tests/e2e/sales-without-tax-live.spec.ts', 'tests/e2e/demo-live.spec.ts', 'tests/e2e/demo-account.spec.ts', 'tests/e2e/last-year-live.spec.ts', 'tests/e2e/report-schedules-live.spec.ts', 'tests/e2e/why-profit-moved.spec.ts', 'tests/e2e/settings-screens.spec.ts', 'tests/e2e/data-source-choices.spec.ts', 'tests/e2e/demo-server-products.spec.ts', 'tests/e2e/product-pictures.spec.ts', 'tests/e2e/product-profit-live.spec.ts', 'tests/e2e/products-screen.spec.ts', 'tests/e2e/home-overview.spec.ts', 'tests/e2e/do-first.spec.ts', 'tests/e2e/advisor-look.spec.ts', 'tests/e2e/advisor-live.spec.ts', 'tests/e2e/decisions-live.spec.ts', 'tests/e2e/demo-decisions.spec.ts', 'tests/e2e/report-snapshots-live.spec.ts', 'tests/e2e/reports-demo.spec.ts', 'tests/e2e/stock-ads-live.spec.ts', 'tests/e2e/inventory-live.spec.ts', 'tests/e2e/report-emails.spec.ts', 'tests/e2e/cost-per-order.spec.ts', 'tests/e2e/top-creatives-live.spec.ts', 'tests/e2e/dynamic-ad-channels.spec.ts', 'tests/e2e/advertising-multi-currency.spec.ts', 'tests/e2e/server-shapes.spec.ts', 'tests/e2e/ad-funds-live.spec.ts', 'tests/e2e/cash-forecast-live.spec.ts', 'tests/e2e/pnl-closing-live.spec.ts', 'tests/e2e/pnl-report-live.spec.ts', 'tests/e2e/pnl-views-live.spec.ts', 'tests/e2e/profit-and-loss.spec.ts', 'tests/e2e/bosta-connection.spec.ts', 'tests/e2e/gateway-fees.spec.ts', 'tests/e2e/salaries.spec.ts', 'tests/e2e/money-basis.spec.ts', 'tests/e2e/business-overview-live.spec.ts', 'tests/e2e/courier-quality-live.spec.ts', 'tests/e2e/customers-live.spec.ts', 'tests/e2e/vat-page.spec.ts', 'tests/e2e/who-owes-what.spec.ts', 'tests/e2e/returns-to-check.spec.ts', 'tests/e2e/cash-forecast-off.spec.ts', 'tests/e2e/ad-spend-freshness-live.spec.ts', 'tests/e2e/expenses-live.spec.ts', 'tests/e2e/costs-expenses-live.spec.ts', 'tests/e2e/expenses-switch-live.spec.ts', 'tests/e2e/urgent-alerts-live.spec.ts', 'tests/e2e/refusal-risk-live.spec.ts', 'tests/e2e/price-changes-live.spec.ts', 'tests/e2e/order-detail-live.spec.ts', 'tests/e2e/products-board-live.spec.ts', 'tests/e2e/products-performance-live.spec.ts', 'tests/e2e/buying-plan-live.spec.ts', 'tests/e2e/profit-calculator.spec.ts', 'tests/e2e/search-pages.spec.ts', 'tests/e2e/plain-errors.spec.ts',
];
/** The job-level environment CI gives every step. Test values: these builds are never deployed. */
export const CI_ENV = Object.freeze({
  NEXT_PUBLIC_SHOPIFY_API_KEY: 'test-shopify-public-client',
  NEXT_PUBLIC_API_URL: 'https://api.stride.test',
  NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3000',
  NEXT_TELEMETRY_DISABLED: '1',
});

/** Public build values the production image is built with, with the defaults the publish workflow uses. They are public (shipped in the browser bundle), not secrets. */
export const PUBLIC_BUILD = Object.freeze([
  { name: 'NEXT_PUBLIC_SENTRY_DSN', required: false, fallback: '', from: 'repository variable NEXT_PUBLIC_SENTRY_DSN (empty is allowed)' },
  { name: 'NEXT_PUBLIC_API_URL', required: false, fallback: 'https://api.metrico.live', from: 'repository variable NEXT_PUBLIC_API_URL' },
  { name: 'NEXT_PUBLIC_SITE_URL', required: false, fallback: 'https://metrico.live', from: 'repository variable NEXT_PUBLIC_SITE_URL' },
  { name: 'NEXT_PUBLIC_APP_URL', required: false, fallback: 'https://app.metrico.live', from: 'repository variable NEXT_PUBLIC_APP_URL' },
  { name: 'NEXT_PUBLIC_SHOPIFY_API_KEY', required: true, fallback: '', from: 'repository variable NEXT_PUBLIC_SHOPIFY_API_KEY (the Shopify app client id)' },
  { name: 'NEXT_PUBLIC_SUPPORT_EMAIL', required: true, fallback: '', from: 'repository variable NEXT_PUBLIC_SUPPORT_EMAIL' },
  { name: 'NEXT_PUBLIC_SHOPIFY_APP_STORE_URL', required: false, fallback: '', from: 'repository variable NEXT_PUBLIC_SHOPIFY_APP_STORE_URL (empty until the app is listed; checked if set)' },
  { name: 'NEXT_PUBLIC_ENABLE_TIKTOK', required: false, fallback: 'true', from: 'repository variable NEXT_PUBLIC_ENABLE_TIKTOK' },
]);
/** Secrets and Azure names: never printed. */
export const DEPLOY_SETTINGS = Object.freeze(['GHCR_USER', 'GHCR_TOKEN', 'AZURE_RESOURCE_GROUP', 'AZURE_CONTAINER_APP']);

// ---------- pure helpers (unit tested) ----------

export function parseArgs(argv) {
  const out = { command: argv[0], pr: null, report: false, skipInstall: false, skipAudit: false, skipContainer: false, allowDirty: false };
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--pr') {
      const value = argv[++i];
      if (!/^[1-9]\d{0,6}$/.test(value ?? '')) throw new Error('--pr needs a pull request number.');
      out.pr = Number(value);
    } else if (arg === '--report') out.report = true;
    else if (arg === '--skip-install') out.skipInstall = true;
    else if (arg === '--skip-audit') out.skipAudit = true;
    else if (arg === '--skip-container') out.skipContainer = true;
    else if (arg === '--allow-dirty') out.allowDirty = true;
    else throw new Error(`Unknown option ${arg}.`);
  }
  if (!['verify', 'deploy', 'release'].includes(out.command ?? '')) throw new Error('Use: verify, deploy or release.');
  if (out.pr && out.command !== 'verify') throw new Error('--pr is only for verify. Deploying is always the current main.');
  if (out.command !== 'verify' && (out.skipInstall || out.skipAudit || out.skipContainer || out.allowDirty)) throw new Error('The --skip-* and --allow-dirty options are only for verify. A release is always fully checked.');
  return out;
}

const stamp = (now) => now.toISOString().replace(/[-:T]/g, '').slice(0, 14);
/** A unique tag per local release: the commit and the time, never reused. */
export function releaseTag(sha, now = new Date()) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('A release needs the full commit SHA.');
  return `local-${sha.slice(0, 12)}-${stamp(now)}`;
}
export const imageRef = (tag) => `${IMAGE_REPOSITORY}:${tag}`;

/** Names the deploy needs, and why a name is wrong. Values are never in the message. */
export function requireSettings(env, { forDeploy = true } = {}) {
  const missing = [];
  if (forDeploy) for (const name of DEPLOY_SETTINGS) if (!env[name]) missing.push(name);
  for (const item of PUBLIC_BUILD) if (item.required && !env[item.name]?.trim()) missing.push(item.name);
  if (missing.length) throw new Error(`Missing in .env.release: ${missing.join(', ')}`);
  const app = env.AZURE_CONTAINER_APP;
  if (app !== undefined && !/^(?!.*--)[a-z][a-z0-9-]{0,30}[a-z0-9]$/.test(app)) throw new Error('AZURE_CONTAINER_APP is not a valid Container App name.');
  const group = env.AZURE_RESOURCE_GROUP;
  if (group !== undefined && (group.length > 90 || [...group].some((c) => c.charCodeAt(0) < 32))) throw new Error('AZURE_RESOURCE_GROUP is not a valid resource group name.');
}

/** The public values for the image build: what is set, or the production default. Returned by name so a caller passes `--build-arg NAME` without the value in a command line. */
export function publicBuildEnv(env) {
  return Object.fromEntries(PUBLIC_BUILD.map((item) => [item.name, (env[item.name] ?? '').trim() || item.fallback]));
}

/** Whether this checkout may be deployed. Only the current main, fully checked, with nothing uncommitted. */
export function deployGate({ headSha, originMainSha, dirty, verified }) {
  if (dirty) throw new Error('The working tree has uncommitted changes. Deploy from a clean checkout of main.');
  if (!/^[a-f0-9]{40}$/.test(headSha ?? '')) throw new Error('Cannot read the current commit.');
  if (headSha !== originMainSha) throw new Error('This checkout is not the latest origin/main. Run: git checkout main && git pull, then try again.');
  if (!verified || verified.sha !== headSha) throw new Error('This commit has not passed `verify` on this machine. Run `release` (or `verify`) first.');
  return true;
}

/** The Azure deploy configuration for a local release: the same shape scripts/deploy-azure.mjs builds in CI, with a local revision suffix. */
export function localDeployConfig({ sha, image, group, app, tag }) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('A release needs the full commit SHA.');
  if (image !== imageRef(tag)) throw new Error('The image must be the published tag for this release.');
  const suffix = tag.toLowerCase();
  return { ...SERVICE, service: 'frontend', sha, image, group, app, suffix, revision: `${app}--${suffix}` };
}

/** The ordered steps. Each is { name, run: [command, ...args], env? } or a named built-in. Mirrors the pull_request run of .github/workflows/ci.yml. */
export function verifySteps({ skipInstall = false, skipAudit = false, container = true } = {}) {
  const steps = [];
  if (!skipInstall) steps.push({ name: 'Install dependencies', run: ['npm', 'ci', '--no-audit', '--no-fund'] });
  steps.push({ name: 'Verify container publication gate', run: ['node', '--test', ...GATE_TESTS, 'scripts/local-release.test.mjs'] });
  if (!skipAudit) steps.push({ name: 'Audit production dependencies', run: ['npm', 'audit', '--omit=dev', '--audit-level=high'] });
  steps.push({ name: 'Lint', run: ['npm', 'run', 'lint'] });
  steps.push({ name: 'Verify merchant contracts and retained compatibility', run: ['node', '--experimental-strip-types', '--test', '--test-concurrency=1', 'tests/unit/*.test.mjs'], glob: true });
  steps.push({ name: 'Typecheck', run: ['npm', 'run', 'typecheck'] });
  steps.push({ name: 'Build', run: ['npm', 'run', 'build'] });
  steps.push({ name: 'Prepare verified standalone server', prepare: true });
  steps.push({ name: 'Install Chromium', run: ['npx', 'playwright', 'install', 'chromium'] });
  steps.push({ name: 'Verify restored UI and current integration flows on desktop and mobile', run: ['npx', 'playwright', 'test', ...E2E_SPECS, '--project=chromium', '--project=mobile-chromium', '--workers=2'] });
  steps.push({ name: 'Test public-site audit failure cases', run: ['npm', 'run', 'test:public-audit'] });
  if (container) steps.push({ name: 'Verify standalone production container', smoke: true });
  return steps;
}

/** The ordered deploy steps after the gate, for the typed-sha prompt and the tests. */
export const DEPLOY_STEPS = Object.freeze(['Require production public configuration', 'Show current and new image', 'Confirm by typing the short commit sha', 'Build the image', 'Log in to GHCR', 'Push the image', 'Deploy the image and verify the new revision', 'Print the rollback command']);

// ---------- side effects ----------

const windows = process.platform === 'win32';
const say = (text) => process.stdout.write(`${text}\n`);

function run(command, args, { env = {}, input, quiet = false, allowFailure = false } = {}) {
  const result = spawnSync(command, args, {
    stdio: quiet ? ['pipe', 'pipe', 'pipe'] : [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'],
    encoding: 'utf8', input, shell: windows, env: { ...process.env, ...env },
  });
  if (!allowFailure && result.status !== 0) throw new Error(`${command} ${args.slice(0, 3).join(' ')} failed${quiet && result.stderr ? `:\n${result.stderr.trim()}` : ''}`);
  return result;
}
const out = (command, args) => run(command, args, { quiet: true }).stdout.trim();

function loadSettings() {
  if (!existsSync('.env.release')) throw new Error('Create .env.release first (copy deploy/local-release.env.example).');
  process.loadEnvFile('.env.release');
  return process.env;
}

function status(sha, state, description) {
  const result = run('gh', ['api', '-X', 'POST', `repos/${REPOSITORY}/statuses/${sha}`, '-f', `state=${state}`, '-f', 'context=local-verify', '-f', `description=${description}`], { quiet: true, allowFailure: true });
  if (result.status !== 0) say(`Could not post the result to GitHub (is \`gh auth login\` done?): ${result.stderr?.trim()}`);
  else say(`Posted "local-verify: ${state}" on ${sha.slice(0, 12)}. This is not the GitHub "verify" check.`);
}

const isDirty = () => out('git', ['status', '--porcelain']) !== '';

async function healthy(url) {
  try {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
    return response.status === 200 && (await response.json()).status === SERVICE.status;
  } catch { return false; }
}

async function runStep(step, env) {
  if (step.prepare) {
    cpSync('.next/static', '.next/standalone/.next/static', { recursive: true });
    cpSync('public', '.next/standalone/public', { recursive: true });
    return;
  }
  if (step.smoke) return smokeContainer(env);
  if (step.glob) {
    // The shell expands tests/unit/*.test.mjs on every platform CI uses; do it here so Windows works too.
    const files = readdirSync('tests/unit').filter((f) => f.endsWith('.test.mjs')).sort().map((f) => `tests/unit/${f}`);
    return run(step.run[0], [...step.run.slice(0, -1), ...files], { env });
  }
  return run(step.run[0], step.run.slice(1), { env });
}

async function smokeContainer(env) {
  rmSync('artifacts/container', { recursive: true, force: true });
  mkdirSync('artifacts/container', { recursive: true });
  try {
    cpSync('.next/standalone', 'artifacts/container/standalone', { recursive: true });
    cpSync('.next/static', 'artifacts/container/static', { recursive: true });
    cpSync('public', 'artifacts/container/public', { recursive: true });
    run('docker', ['buildx', 'build', '--load', '--build-context', 'release-artifact=./artifacts/container', '--tag', 'metrico-frontend:ci', '.'], { env });
    run('docker', ['rm', '-f', SMOKE_CONTAINER], { quiet: true, allowFailure: true });
    run('docker', ['run', '-d', '--name', SMOKE_CONTAINER, '-p', `127.0.0.1:${SMOKE_PORT}:${SERVICE.port}`, 'metrico-frontend:ci']);
    for (let attempt = 0; attempt < 30; attempt++) {
      try { if ((await fetch(`http://127.0.0.1:${SMOKE_PORT}${SERVICE.path}`, { signal: AbortSignal.timeout(5000) })).ok) return; } catch { /* not up yet */ }
      await sleep(2000);
    }
    run('docker', ['logs', SMOKE_CONTAINER], { allowFailure: true });
    throw new Error('The production container did not answer /api/health in time.');
  } finally {
    run('docker', ['rm', '-f', SMOKE_CONTAINER], { quiet: true, allowFailure: true });
    rmSync('artifacts/container', { recursive: true, force: true });
  }
}

async function verify(options) {
  if (!options.allowDirty && isDirty()) throw new Error('The working tree has uncommitted changes. Commit or stash them, or use --allow-dirty to check them anyway (nothing is recorded as verified then).');
  if (options.pr) {
    run('git', ['fetch', 'origin', `pull/${options.pr}/head:local-pr-${options.pr}`, '--force']);
    run('git', ['checkout', `local-pr-${options.pr}`]);
  }
  const sha = out('git', ['rev-parse', 'HEAD']);
  say(`\nChecking ${sha.slice(0, 12)}${options.pr ? ` (pull request #${options.pr})` : ''}.\n`);
  const steps = verifySteps({ skipInstall: options.skipInstall, skipAudit: options.skipAudit, container: !options.skipContainer });
  const started = Date.now();
  for (const [index, step] of steps.entries()) {
    say(`\n[${index + 1}/${steps.length}] ${step.name}`);
    const stepStart = Date.now();
    try {
      await runStep(step, { ...CI_ENV, ...(step.env ?? {}) });
    } catch (error) {
      say(`\nFAILED: ${step.name}\n${error.message}`);
      if (options.report && !options.allowDirty) status(sha, 'failure', `Failed locally at: ${step.name}`.slice(0, 140));
      process.exitCode = 1;
      return;
    }
    say(`    ok (${Math.round((Date.now() - stepStart) / 1000)}s)`);
  }
  say(`\nAll ${steps.length} steps passed in ${Math.round((Date.now() - started) / 60000)} min for ${sha.slice(0, 12)}.`);
  if (options.allowDirty || options.skipContainer || options.skipInstall || options.skipAudit) return say('Not recorded as verified: some checks were skipped or the working tree had changes.');
  mkdirSync('.local-release', { recursive: true });
  writeFileSync(VERIFIED_FILE, JSON.stringify({ sha, pr: options.pr, at: new Date().toISOString() }, null, 2));
  if (options.report) status(sha, 'success', 'All CI checks passed on the developer machine');
}

/** Always asks. There is deliberately no flag that answers for you. */
async function confirm(question, expected) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question(`${question}\nType "${expected}" to continue: `)).trim();
  rl.close();
  if (answer !== expected) throw new Error('Cancelled. Nothing was deployed.');
}

async function deploy() {
  const env = loadSettings();
  requireSettings(env);
  // The same check the publish workflow makes before it builds: a listing URL, if set, must be a specific approved Shopify listing.
  run('node', ['scripts/require-shopify-listing.mjs'], { env: publicBuildEnv(env) });
  run('git', ['fetch', 'origin', 'main'], { quiet: true });
  const headSha = out('git', ['rev-parse', 'HEAD']);
  const verified = existsSync(VERIFIED_FILE) ? JSON.parse(readFileSync(VERIFIED_FILE, 'utf8')) : null;
  deployGate({ headSha, originMainSha: out('git', ['rev-parse', 'origin/main']), dirty: isDirty(), verified });

  const group = env.AZURE_RESOURCE_GROUP;
  const app = env.AZURE_CONTAINER_APP;
  if (run('az', ['account', 'show'], { quiet: true, allowFailure: true }).status !== 0) throw new Error('Not signed in to Azure. Run: az login');
  const base = ['--name', app, '--resource-group', group];
  const current = azureCommand(['containerapp', 'show', ...base, '--query', '{image:properties.template.containers[0].image,ready:properties.latestReadyRevisionName}']) ?? {};
  const tag = releaseTag(headSha);
  const image = imageRef(tag);
  say(`\nDeploy ${headSha.slice(0, 12)} to ${app} (${group}).\n  new image:        ${image}\n  current image:    ${current.image ?? 'unknown'}\n  current revision: ${current.ready ?? 'unknown'}`);
  await confirm('This changes the live app.', headSha.slice(0, 12));

  const publicEnv = publicBuildEnv(env);
  const buildArgs = Object.keys(publicEnv).flatMap((name) => ['--build-arg', name]);
  run('docker', ['build', '--platform', 'linux/amd64', ...buildArgs, '-t', image, '.'], { env: publicEnv });
  run('docker', ['login', 'ghcr.io', '-u', env.GHCR_USER, '--password-stdin'], { input: env.GHCR_TOKEN });
  run('docker', ['push', image]);

  const config = localDeployConfig({ sha: headSha, image, group, app, tag });
  const result = await deployAzure(config, {
    azure: async (args, mutation = false) => azureCommand(args, mutation),
    patchAzure: async (resourceId, body) => azurePatchCommand(resourceId, body),
    latestMain: async () => {
      const line = out('git', ['ls-remote', 'origin', 'refs/heads/main']);
      return line.split(/\s+/)[0] === headSha ? headSha : null;
    },
    healthyHttp: healthy,
  });
  if (result.skipped) return say('\nSkipped: main has moved on since you started. Run release again.');
  say(`\nDeployed ${result.revision}.`);
  say(`To go back: az containerapp update -g ${group} -n ${app} --image ${current.image ?? '<previous image>'}`);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.command === 'verify') return verify(options);
  if (options.command === 'deploy') return deploy();
  // release: the latest main, checked, then deployed.
  if (isDirty()) throw new Error('The working tree has uncommitted changes.');
  run('git', ['checkout', 'main']);
  run('git', ['pull', '--ff-only', 'origin', 'main']);
  await verify({ ...options, report: true });
  if (process.exitCode) return;
  return deploy();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    say(`\n${error.message}`);
    process.exitCode = 1;
  });
}
