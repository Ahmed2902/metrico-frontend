// node docs/brand/check.mjs : every text pair must reach 4.5:1, and the chart and cost colours must stay apart for colour-blind readers.
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("tokens.css", import.meta.url), "utf8");
const read = (block) => Object.fromEntries([...block.matchAll(/--mx-([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
const at = css.indexOf("html[data-stride-theme");
export const THEMES = { light: read(css.slice(0, at)), dark: read(css.slice(at)) };
const lin = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
export const contrast = (a, b) => { const l = [a, b].map((h) => { const [r, g, c] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * c; }).sort((x, y) => y - x); return (l[0] + 0.05) / (l[1] + 0.05); };
// Machado, Oliveira and Fernandes 2009, full severity.
const CVD = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]], [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]]];
const oklab = ([r, g, b]) => { const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const see = (h, k) => { const c = lin(h); return oklab(CVD[k].map((row) => Math.min(1, Math.max(0, row[0] * c[0] + row[1] * c[1] + row[2] * c[2])))); };
const apart = (a, b) => Math.min(...CVD.map((_, k) => 100 * Math.hypot(...see(a, k).map((v, i) => v - see(b, k)[i]))));
const TEXT = [...["text", "text-secondary", "text-muted", "accent", "success", "warning", "danger"].flatMap((r) => ["canvas", "surface", "card", "surface-subtle"].map((g) => [r, g])), ["on-accent", "accent"], ["on-accent", "accent-hover"], ["sidebar-text", "sidebar-bg"], ["sidebar-text-muted", "sidebar-bg"], ["sidebar-text-muted", "sidebar-active"], ...["success", "warning", "danger", "info", "unknown", "estimated", "assumed", "confirmed", "preview"].map((r) => [r, `${r}-bg`]), ["accent", "accent-soft"]];
export function check() {
  const out = {};
  for (const [name, t] of Object.entries(THEMES)) {
    const ratios = TEXT.map(([a, b]) => [contrast(t[a], t[b]), `${a} on ${b}`]).concat([[contrast("#ffffff", t["nav-active"]), "white on nav-active"]]).sort((x, y) => x[0] - y[0]);
    const pairs = (n, count) => Array.from({ length: count }, (_, i) => Array.from({ length: count - i - 1 }, (__, j) => [apart(t[`${n}-${i + 1}`], t[`${n}-${i + j + 2}`]), `${n}-${i + 1}/${n}-${i + j + 2}`])).flat().sort((x, y) => x[0] - y[0])[0];
    out[name] = { low: ratios[0], chart: pairs("chart", 6), cost: pairs("cost", 4) };
  }
  return out;
}
if (process.argv[1]?.endsWith("check.mjs")) { const r = check(); console.log(r); if (Object.values(r).some((v) => v.low[0] < 4.5)) process.exit(1); }
