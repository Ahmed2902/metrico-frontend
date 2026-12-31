// Regenerates public/demo/*.webp from the real app's demo mode.
// Usage: npm run capture:demo   (needs the Playwright browser; starts the dev server through playwright.config.ts)
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import sharp from "sharp";

const out = "tmp/demo-capture";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const run = spawnSync("npx", ["playwright", "test", "tests/e2e/capture-demo.spec.ts", "--project=chromium", "--trace", "off", "--reporter=line"], {
  stdio: "inherit",
  env: { ...process.env, CAPTURE_DEMO: "1", CAPTURE_OUT: out },
});
if (run.status !== 0) process.exit(run.status ?? 1);

mkdirSync("public/demo", { recursive: true });
for (const file of readdirSync(out).filter((f) => f.endsWith(".png"))) {
  const mobile = file.includes("-mobile"), card = file.startsWith("card-");
  const target = `public/demo/${file.replace(".png", ".webp")}`;
  await sharp(`${out}/${file}`).resize({ width: mobile ? 780 : card ? 1400 : 2000, withoutEnlargement: true }).webp({ quality: 80, effort: 6 }).toFile(target);
  console.log(target, `${Math.round(statSync(target).size / 1024)} KB`);
}
rmSync(out, { recursive: true, force: true });
