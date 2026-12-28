import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { azureCommand, azurePatchCommand, frontendReleasePatch, deployAzure, deploymentConfig } from './deploy-azure.mjs';
import { releaseStillCurrent } from './require-main-ci.mjs';

const sha = 'a'.repeat(40);
test('empty Azure query output means the revision has not been created yet', () => {
  assert.equal(
    azureCommand(['containerapp', 'revision', 'list'], false, () => ''),
    null,
  );
});
test('Azure command failures do not print secret-bearing output', () => {
  assert.throws(
    () =>
      azureCommand(['containerapp', 'update'], true, () => {
        throw new Error('private-fixture-setting');
      }),
    (error) => !error.message.includes('private-fixture-setting'),
  );
});
function environment(service = 'backend') {
  return {
    DEPLOY_SERVICE: service,
    GITHUB_REPOSITORY:
      service === 'backend' ? 'Ahmed2902/ShopifyBackend' : 'Ahmed2902/metrico-frontend',
    GITHUB_REF: 'refs/heads/main',
    RELEASE_SHA: sha,
    RELEASE_IMAGE: `ghcr.io/ahmed2902/metrico-${service}:${service === 'backend' ? 'azure-' : ''}release-${sha}-123456-1`,
    AZURE_RESOURCE_GROUP: 'metrico-production',
    AZURE_CONTAINER_APP: `metrico-${service}`,
    GITHUB_RUN_ID: '123456',
    GITHUB_RUN_ATTEMPT: '1',
  };
}
function app(config) {
  return {
    mode: 'Single',
    external: true,
    port: config.port,
    fqdn: 'metrico.fixture.northeurope.azurecontainerapps.io',
    registries: [{ server: 'ghcr.io', passwordSecretRef: 'registry-token' }],
    scale: { minReplicas: 1, maxReplicas: 1 },
    latest: 'old',
    ready: 'old',
    containers: [
      {
        name: config.service,
        command: [],
        args: [],
        probes: [
          { type: 'Readiness', httpGet: { path: config.path, port: config.port } },
          {
            type: 'Startup',
            httpGet: { path: '/health/live', port: 3001 },
            failureThreshold: 60,
            periodSeconds: 10,
          },
        ],
      },
    ],
  };
}
function harness(config = deploymentConfig(environment()), options = {}) {
  const initial = app(config);
  options.configure?.(initial);
  const mutations = [];
  const httpCalls = [];
  let updated = false;
  let reads = 0;
  let mainReads = 0;
  const snapshot = {
    id: `/subscriptions/11111111-1111-1111-1111-111111111111/resourceGroups/${config.group}/providers/Microsoft.App/containerApps/${config.app}`,
    location: 'northeurope',
    template: { containers: structuredClone(initial.containers), scale: { minReplicas: 0, maxReplicas: 2 } },
  };
  const dependencies = {
    patchAzure: async (id, body) => {
      assert.equal(id, snapshot.id);
      mutations.push(body);
      updated = true;
      initial.containers[0].probes = body.properties.template.containers[0].probes;
    },
    azure: async (args, mutation = false) => {
      if (mutation) {
        mutations.push(args);
        updated = true;
        return null;
      }
      if (args[1] === 'show') {
        if (args.includes('{id:id,location:location,template:properties.template}')) return snapshot;
        if (!updated) return initial;
        reads++;
        if (options.oldReady) return initial;
        return { ...initial, latest: config.revision, ready: config.revision };
      }
      assert.equal(args[1], 'revision');
      if (options.noRevision || (options.delay && reads === 1)) return null;
      return {
        active: true,
        health: 'Healthy',
        provisioning: 'Provisioned',
        running: 'Running',
        containers: [{ name: config.service, image: config.image }],
        ...options.revision,
      };
    },
    latestMain: async () => {
      mainReads++;
      if (mainReads === 2) options.afterMainCheck?.(snapshot);
      return options.main?.(mainReads) ?? sha;
    },
    healthyHttp: async (url, status) => {
      httpCalls.push([url, status]);
      return options.http ?? true;
    },
    sleep: async () => {},
    attempts: 2,
    log: () => {},
  };
  return { config, dependencies, mutations, httpCalls };
}

for (const service of ['backend', 'frontend']) {
  test(`deploys the published ${service} publication tag and checks the new revision`, async () => {
    const h = harness(deploymentConfig(environment(service)), { delay: true });
    const result = await deployAzure(h.config, h.dependencies);
    assert.equal(result.revision, h.config.revision);
    assert.equal(result.previousRevision, 'old');
    assert.equal(h.mutations.length, 1);
    if (service === 'frontend') {
      const template = h.mutations[0].properties.template;
      assert.equal(template.containers[0].image, h.config.image);
      assert.equal(template.revisionSuffix, h.config.suffix);
      assert.deepEqual(template.scale, { minReplicas: 0, maxReplicas: 2 });
    } else {
      const args = h.mutations[0];
      assert.equal(args[args.indexOf('--image') + 1], h.config.image);
      assert.equal(args[args.indexOf('--container-name') + 1], service);
      assert.ok(args.includes(`SENTRY_RELEASE=${service}-${sha}`));
      assert.ok(!args.some((value) => /replace-env|remove-env|secret|registry-password|command/.test(value)));
    }
    assert.deepEqual(h.httpCalls, [
      [`https://${app(h.config).fqdn}${h.config.path}`, h.config.status],
    ]);
  });
}

test('deploys the tested frontend after branch housekeeping advanced main', async () => {
  const h = harness(deploymentConfig(environment('frontend')));
  let checks = 0;
  h.dependencies.latestMain = async () => {
    checks++;
    return await releaseStillCurrent({
      sha, mainSha: 'b'.repeat(40),
      compare: async () => ({ status: 'ahead', merge_base_commit: { sha },
        files: [{ filename: '.github/workflows/safe-merged-branch-cleanup.yml' }] }),
    }) ? sha : null;
  };
  const result = await deployAzure(h.config, h.dependencies);
  assert.equal(result.revision, h.config.revision);
  assert.equal(h.mutations.length, 1);
  assert.equal(checks, 2);
});

test('a runtime change during preflight supersedes a maintenance-only advance', async () => {
  const h = harness(deploymentConfig(environment('frontend')));
  let checks = 0;
  h.dependencies.latestMain = async () => {
    checks++;
    return await releaseStillCurrent({
      sha, mainSha: 'b'.repeat(40),
      compare: async () => ({ status: 'ahead', merge_base_commit: { sha },
        files: [{ filename: checks === 1 ? '.github/workflows/safe-merged-branch-cleanup.yml' : 'src/app/app/page.tsx' }] }),
    }) ? sha : null;
  };
  assert.deepEqual(await deployAzure(h.config, h.dependencies), { skipped: true });
  assert.deepEqual(h.mutations, []);
});

test('frontend release installs all HTTP probes when Azure has no readiness probe', async () => {
  const h = harness(deploymentConfig(environment('frontend')), {
    configure: (value) => { value.containers[0].probes = []; },
  });
  await deployAzure(h.config, h.dependencies);
  const probes = h.mutations[0].properties.template.containers[0].probes;
  assert.deepEqual(probes.map((probe) => probe.type), ['Startup', 'Readiness', 'Liveness']);
  for (const probe of probes) {
    assert.deepEqual(probe.httpGet, { path: '/api/health', port: 3000, scheme: 'HTTP' });
    assert.ok(probe.failureThreshold >= 1 && probe.failureThreshold <= 10);
  }
  // A visitor waits for the first two while the site wakes up; the site still gets over a minute to start.
  assert.ok(probes[0].initialDelaySeconds <= 5 && probes[0].periodSeconds <= 10 && probes[1].initialDelaySeconds <= 5);
  assert.ok(probes[0].periodSeconds * probes[0].failureThreshold >= 60);
});

test('frontend reads the current template after the remote main check', async () => {
  const h = harness(deploymentConfig(environment('frontend')), {
    afterMainCheck: (snapshot) => {
      snapshot.template.containers[0].env = [{ name: 'OPERATOR_SETTING', value: 'updated-during-check' }];
      snapshot.template.scale = { minReplicas: 1, maxReplicas: 4 };
    },
  });
  await deployAzure(h.config, h.dependencies);
  assert.equal(h.mutations[0].properties.template.containers[0].env[0].value, 'updated-during-check');
  assert.deepEqual(h.mutations[0].properties.template.scale, { minReplicas: 1, maxReplicas: 4 });
});

test('frontend patch preserves settings and secret references without changing the source snapshot', () => {
  const config = deploymentConfig(environment('frontend'));
  const snapshot = {
    id: `/subscriptions/11111111-1111-1111-1111-111111111111/resourceGroups/${config.group}/providers/Microsoft.App/containerApps/${config.app}`,
    location: 'northeurope',
    template: {
      revisionSuffix: 'old',
      scale: { minReplicas: 0, maxReplicas: 3 },
      volumes: [{ name: 'example', storageName: 'existing', storageType: 'AzureFile' }],
      containers: [{ name: 'frontend', resources: { cpu: 0.5, memory: '1Gi' },
        env: [{ name: 'API_URL', value: 'https://api.metrico.live' },
          { name: 'TOKEN', secretRef: 'existing-token' },
          { name: 'SENTRY_RELEASE', secretRef: 'old-release' }],
        volumeMounts: [{ volumeName: 'example', mountPath: '/existing' }] }],
    },
  };
  const before = structuredClone(snapshot);
  const body = frontendReleasePatch(snapshot, config, 'frontend');
  assert.deepEqual(snapshot, before);
  const container = body.properties.template.containers[0];
  assert.deepEqual(container.env.slice(0, 2), snapshot.template.containers[0].env.slice(0, 2));
  assert.deepEqual(container.env[2], { name: 'SENTRY_RELEASE', value: `frontend-${sha}` });
  assert.deepEqual(container.resources, snapshot.template.containers[0].resources);
  assert.deepEqual(container.volumeMounts, snapshot.template.containers[0].volumeMounts);
  assert.deepEqual(body.properties.template.volumes, snapshot.template.volumes);
  assert.deepEqual(body.properties.template.scale, snapshot.template.scale);
  assert.equal(body.properties.configuration, undefined);
  assert.throws(() => frontendReleasePatch({ ...snapshot, id: snapshot.id.replace(config.app, 'another-app') }, config, 'frontend'));
  assert.throws(() => frontendReleasePatch(snapshot, config, 'another-container'));
});

test('frontend template patch is private and deleted after both success and failure', () => {
  for (const fail of [false, true]) {
    let file;
    const execute = (_command, args) => {
      file = args[args.indexOf('--body') + 1].slice(1);
      assert.equal(statSync(file).mode & 0o777, 0o600);
      assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { fixture: 'private-value' });
      assert.ok(!args.some((item) => item.includes('private-value')));
      if (fail) throw new Error('private-value');
      return '';
    };
    if (fail) assert.throws(() => azurePatchCommand('/fixture', { fixture: 'private-value' }, execute),
      (error) => !error.message.includes('private-value'));
    else azurePatchCommand('/fixture', { fixture: 'private-value' }, execute);
    assert.equal(existsSync(file), false);
  }
});
for (const main of [() => 'c'.repeat(40), (count) => (count === 1 ? sha : 'c'.repeat(40))]) {
  test('does not mutate Azure when main advances before deployment', async () => {
    const h = harness(undefined, { main });
    assert.equal((await deployAzure(h.config, h.dependencies)).skipped, true);
    assert.equal(h.mutations.length, 0);
  });
}
test('cannot verify main: deployment stops without changing Azure', async () => {
  const h = harness();
  h.dependencies.latestMain = async () => {
    throw new Error('GitHub unavailable');
  };
  await assert.rejects(deployAzure(h.config, h.dependencies), /GitHub unavailable/);
  assert.equal(h.mutations.length, 0);
});
for (const [label, configure] of [
  [
    'multiple revisions',
    (value) => {
      value.mode = 'Multiple';
    },
  ],
  [
    'command override',
    (value) => {
      value.containers[0].command = ['node', 'dist/server.js'];
    },
  ],
  [
    'missing readiness',
    (value) => {
      value.containers[0].probes = [];
    },
  ],
  [
    'short startup window',
    (value) => {
      value.containers[0].probes[1].failureThreshold = 3;
    },
  ],
  [
    'multiple backend replicas',
    (value) => {
      value.scale.maxReplicas = 2;
    },
  ],
  [
    'missing private registry',
    (value) => {
      value.registries = [];
    },
  ],
]) {
  test(`rejects ${label} without changing the deployment`, async () => {
    const h = harness(undefined, { configure });
    await assert.rejects(deployAzure(h.config, h.dependencies));
    assert.equal(h.mutations.length, 0);
  });
}
for (const options of [
  { oldReady: true },
  { noRevision: true },
  { http: false },
  { revision: { health: 'Unhealthy' } },
  { revision: { containers: [{ name: 'backend', image: 'wrong-image' }] } },
]) {
  test(`does not report rollout success for ${JSON.stringify(options)}`, async () => {
    const h = harness(undefined, options);
    await assert.rejects(deployAzure(h.config, h.dependencies), /did not become ready/);
  });
}
test('a failed migration/revision fails deployment even if the old revision serves HTTP', async () => {
  const h = harness(undefined, { oldReady: true, revision: { provisioning: 'Failed' } });
  await assert.rejects(deployAzure(h.config, h.dependencies), /failed/);
  assert.equal(h.httpCalls.length, 0);
});
test('a retried deployment reuses the image published by the first attempt and gets its own revision', async () => {
  const original = deploymentConfig(environment('frontend'));
  const retry = deploymentConfig({ ...environment('frontend'), GITHUB_RUN_ATTEMPT: '2', PUBLICATION_RUN_ATTEMPT: '1' });
  assert.equal(retry.image, original.image);
  assert.notEqual(retry.revision, original.revision);
  assert.equal(retry.suffix, `gh-${sha.slice(0, 12)}-123456-2`);
});
for (const overrides of [
  { GITHUB_REF: 'refs/heads/feature' },
  { GITHUB_REPOSITORY: 'someone/fork' },
  { RELEASE_SHA: 'main' },
  { RELEASE_IMAGE: 'ghcr.io/ahmed2902/metrico-backend:latest' },
  { RELEASE_IMAGE: `ghcr.io/ahmed2902/metrico-frontend:release-${sha}-123456-1` },
  { RELEASE_IMAGE: `ghcr.io/ahmed2902/metrico-backend:azure-release-${sha}-999999-1` },
  { GITHUB_RUN_ATTEMPT: '2' },
  { PUBLICATION_RUN_ATTEMPT: '2' },
  { PUBLICATION_RUN_ATTEMPT: '' },
  { PUBLICATION_RUN_ATTEMPT: '0' },
  { PUBLICATION_RUN_ATTEMPT: 'not-an-attempt' },
  { GITHUB_RUN_ATTEMPT: '2', PUBLICATION_RUN_ATTEMPT: '1', RELEASE_IMAGE: `ghcr.io/ahmed2902/metrico-frontend:release-${sha}-999999-1` },
  { AZURE_RESOURCE_GROUP: '' },
  { AZURE_CONTAINER_APP: '' },
  { GITHUB_RUN_ID: 'not-a-run' },
]) {
  test(`rejects an invalid deployment identity/input: ${Object.keys(overrides)}`, () => {
    assert.throws(() => deploymentConfig({ ...environment(), ...overrides }));
  });
}
