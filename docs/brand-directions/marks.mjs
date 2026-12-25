/* The three marks, drawn by hand on a 64 grid. Two parts each, so a mark works in one colour or two. */
import { readFileSync } from "node:fs";
const letters = JSON.parse(readFileSync(new URL("./letters.json", import.meta.url)));
export const MARKS = {
  a: { body: "M6 10H53L42 21V54H30V22H18V54H6Z", part: "M58 13V54H46V25Z" },
  b: { body: "M8 38V8H56V38H46V18H37V38H27V18H18V38Z", part: "M8 44H56V48H8ZM8 52H56V56H8Z" },
  c: {
    body: "M6 40V25A15 15 0 0 1 32 14A15 15 0 0 1 58 25V40Q52 44 46 40V25A4 4 0 0 0 38 25V40Q32 36 26 40V25A4 4 0 0 0 18 25V40Q12 44 6 40Z", part: "M6 46Q12 50 18 46V56H6ZM26 46Q32 42 38 46V56H26ZM46 46Q52 50 58 46V56H46Z",
    // Up to 20 px the wave becomes a straight cut on the pixel grid.
    small: { body: "M4 40V24A14 14 0 0 1 32 14A14 14 0 0 1 60 24V40H48V26A4 4 0 0 0 40 26V40H24V26A4 4 0 0 0 16 26V40Z", part: "M4 48H16V56H4ZM24 48H40V56H24ZM48 48H60V56H48Z" },
  },
};
/** The symbol. `one` draws both parts in the current colour. */
export function symbol(k, { size = 64, part, title = "", ground = "" } = {}) {
  const m = size <= 20 && MARKS[k].small ? MARKS[k].small : MARKS[k];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64" ${title ? `role="img" aria-label="${title}"` : 'aria-hidden="true"'} fill="currentColor">${ground}<path d="${m.body}"/><path d="${m.part}"${part ? ` fill="${part}"` : ""}/></svg>`;
}
/** The wordmark: the symbol is the m, and the other letters sit on its x-height. */
export function wordmark(k, { height = 40, part, title = "Metrico" } = {}) {
  const l = letters[k], m = MARKS[k], base = { a: 54, b: 38, c: 56 }[k], x = { a: 61, b: 59, c: 60 }[k], w = x + l.width, top = { a: -10, b: -8, c: -9 }[k];
  const rules = k === "b" ? `M8 44H${w - 3}V48H8ZM8 52H${w - 3}V56H8Z` : m.part;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="wm" height="${height}" viewBox="4 ${top} ${(w - 2).toFixed(1)} ${68 - top - 4}" role="img" aria-label="${title}" fill="currentColor"><path d="${m.body}"/><path d="${l.d}" transform="translate(${x} ${base})"/><path d="${rules}"${part ? ` fill="${part}"` : ""}/></svg>`;
}
/** The app icon: the mark on the brand's own ground, with a safe margin on every side. */
export function appIcon(k, { size = 180, ground, ink, part, radius = 0.225 } = {}) {
  const m = size <= 20 && MARKS[k].small ? MARKS[k].small : MARKS[k], z = size <= 20 ? 1.2 : 1.62, o = (64 * z - 64) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-o} ${-o} ${64 * z} ${64 * z}" role="img" aria-label="App icon at ${size} pixels"><rect x="${-o}" y="${-o}" width="${64 * z}" height="${64 * z}" rx="${64 * z * radius}" fill="${ground}"/><path fill="${ink}" d="${m.body}"/><path fill="${part}" d="${m.part}"/></svg>`;
}
