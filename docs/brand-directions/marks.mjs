/* The three marks, drawn by hand on a 64 grid. `part` is the piece that may take the accent; `small` replaces the mark up to 20 px. */
import { readFileSync } from "node:fs";
const letters = JSON.parse(readFileSync(new URL("./letters.json", import.meta.url)));
const f = (v) => +v.toFixed(2);
/** Bands that start apart on the left and close up into one bar on the right. */
export const streams = (ys, w, e, x1, x2, { from = 4, to = 60, mid = 32 } = {}) => ys.map((y, i) => {
  const t = mid + (i - (ys.length - 1) / 2) * e, m = (x1 + x2) / 2;
  return `M${from} ${f(y - w / 2)}H${x1}C${m} ${f(y - w / 2)} ${m} ${f(t - e / 2)} ${x2} ${f(t - e / 2)}H${to}V${f(t + e / 2)}H${x2}C${m} ${f(t + e / 2)} ${m} ${f(y + w / 2)} ${x1} ${f(y + w / 2)}H${from}Z`;
});
const arcs = (list, R, r, cx) => list.map(([a, b]) => {
  const p = (q, d) => `${f(cx + q * Math.cos((d * Math.PI) / 180))} ${f(32 + q * Math.sin((d * Math.PI) / 180))}`;
  return `M${p(R, a)}A${R} ${R} 0 0 1 ${p(R, b)}L${p(r, b)}A${r} ${r} 0 0 0 ${p(r, a)}Z`;
}).join("");
export const MARKS = {
  a: { body: streams([8.5, 24.2, 39.8, 55.5], 9, 6, 10, 40).join(""), part: "", small: { body: streams([10, 32, 54], 12, 8, 4, 40).join(""), part: "" } },
  b: { body: "M29 4A28 28 0 0 0 29 60Z", part: arcs([[-88, -55], [-39, -8], [8, 39], [55, 88]], 28, 20, 35), small: { body: "M28 4A28 28 0 0 0 28 60Z", part: arcs([[-86, -42], [-19, 19], [42, 86]], 28, 16, 36) } },
  c: { body: "M4 10H31A23 23 0 0 0 54 33V60H4Z", part: "M40 4H60V24A20 20 0 0 1 40 4Z", small: { body: "M4 12H28A24 24 0 0 0 52 36V60H4Z", part: "M40 4H60V24A20 20 0 0 1 40 4Z" } },
};
const pick = (k, size) => (size <= 20 ? MARKS[k].small : MARKS[k]);
const draw = (m, part) => `<path d="${m.body}"/>${m.part ? `<path d="${m.part}"${part ? ` fill="${part}"` : ""}/>` : ""}`;
/** The symbol. Without `part` it is drawn in one colour. */
export const symbol = (k, { size = 64, part, title = "" } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64" ${title ? `role="img" aria-label="${title}"` : 'aria-hidden="true"'} fill="currentColor">${draw(pick(k, size), part)}</svg>`;
/** The wordmark: the symbol, then the whole name as outlines, centred on the x-height. */
export function wordmark(k, { height = 40, part, title = "Metrico" } = {}) {
  const l = letters[k];
  return `<svg xmlns="http://www.w3.org/2000/svg" class="wm" height="${height}" viewBox="${k === "b" ? 1 : 4} 0 ${f((k === "b" ? 79 : 76) + l.width)} 64" role="img" aria-label="${title}" fill="currentColor">${draw(MARKS[k], part)}<path d="${l.d}" transform="translate(77 50)"/></svg>`;
}
/** The app icon: the mark on the brand's own ground, with a safe margin on every side. */
export function appIcon(k, { size = 180, ground, ink, part, radius = 0.225 } = {}) {
  const z = size <= 20 ? 1.24 : 1.7, o = f((64 * z - 64) / 2), w = f(64 * z);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-o} ${-o} ${w} ${w}" role="img" aria-label="App icon at ${size} pixels" fill="${ink}"><rect x="${-o}" y="${-o}" width="${w}" height="${w}" rx="${f(w * radius)}" fill="${ground}"/>${draw(pick(k, size), part)}</svg>`;
}
