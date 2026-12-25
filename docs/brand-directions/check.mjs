// node docs/brand-directions/check.mjs : contrast of every text role, and how far apart colours stay for colour-blind readers.
import { TOKENS } from "./tokens.mjs";
const lin = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
export const contrast = (a, b) => { const l = [a, b].map((h) => { const [r, g, c] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * c; }).sort((x, y) => y - x); return (l[0] + 0.05) / (l[1] + 0.05); };
// Machado, Oliveira and Fernandes 2009, full severity, in linear RGB.
const CVD = { normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]], tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]] };
const oklab = ([r, g, b]) => { const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const see = (h, k) => { const c = lin(h); return oklab(CVD[k].map((row) => Math.min(1, Math.max(0, row[0] * c[0] + row[1] * c[1] + row[2] * c[2])))); };
export const apart = (a, b, k) => 100 * Math.hypot(...see(a, k).map((v, i) => v - see(b, k)[i]));
export function report() {
  const out = {};
  for (const [d, modes] of Object.entries(TOKENS)) for (const [mode, t] of Object.entries(modes)) {
    const text = Object.fromEntries(["text", "muted", "accent", "good", "bad", "warn"].map((r) => [r, Math.min(contrast(t[r], t.bg), contrast(t[r], t.surface))])); text.onAccent = contrast(t.onAccent, t.accent);
    const far = (list) => Math.min(...Object.keys(CVD).flatMap((k) => list.map(([a, b]) => apart(a, b, k))));
    const pairs = t.chart.flatMap((a, i) => t.chart.slice(i + 1).map((b) => [a, b]));
    out[`${d}-${mode}`] = { text, lowest: Math.min(...Object.values(text)), chart: far(pairs), chartOnGround: Math.min(...t.chart.map((c) => contrast(c, t.surface))), accentVsStatus: far(["good", "bad", "warn"].map((r) => [t.accent, t[r]])), worst: Object.keys(CVD).flatMap((k) => pairs.map(([a, b]) => [apart(a, b, k).toFixed(1), k, a, b])).sort((x, y) => x[0] - y[0])[0].join(" ") };
  }
  return out;
}
if (process.argv[1]?.endsWith("check.mjs")) for (const [k, v] of Object.entries(report())) console.log(k, "lowest text", v.lowest.toFixed(2), "| chart apart", v.chart.toFixed(1), "| chart on ground", v.chartOnGround.toFixed(2), "| accent vs status", v.accentVsStatus.toFixed(1), "| worst", v.worst);
