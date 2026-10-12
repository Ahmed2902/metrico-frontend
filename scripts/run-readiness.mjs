import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

const require = createRequire(import.meta.url);
const cli = require.resolve("@playwright/test/cli");
// A failed desktop phase must not leave a previous mobile report looking current.
if (process.env.CI) rmSync(new URL("../artifacts/browser/", import.meta.url), { recursive: true, force: true });
const mobileSpecs = [
  "tests/e2e/landing.spec.ts",
  "tests/e2e/metrico-ui-finish.spec.ts",
  "tests/e2e/public-recovery.spec.ts",
  "tests/e2e/metrico-onboarding.spec.ts",
  "tests/e2e/conversion-signals.spec.ts",
  "tests/e2e/tracking-validation.spec.ts",
  "tests/e2e/remaining-integrations.spec.ts",
];

for (const [phase, args] of [
  ["desktop", ["test", "--project=chromium"]],
  ["mobile", ["test", ...mobileSpecs, "--project=mobile-chromium"]],
]) {
  console.log(`Metrico readiness: ${phase}`);
  const result = spawnSync(process.execPath, [cli, ...args], {
    stdio: "inherit",
    env: { ...process.env, METRICO_E2E_PHASE: phase },
  });
  if (result.error) {
    console.error("Could not start the readiness test runner:", result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
