// The Your share logo and its lockups, built from the mark in ../marks.mjs and the outlined words in words.json.
import { readFileSync } from "node:fs";
import { MARKS } from "../marks.mjs";
export const W = JSON.parse(readFileSync(new URL("words.json", import.meta.url)));
export const C = { night: "#0C0E12", paper: "#FFFFFF", ink: "#0C0E12", snow: "#F4F5F7", blue: "#2757F0", sky: "#6F9BFF" };
const f = (v) => +v.toFixed(2);
export const mark = (ink, part, small = false) => { const m = small ? MARKS.c.small : MARKS.c; return `<path d="${m.body}" fill="${ink}"/><path d="${m.part}" fill="${part}"/>`; };
const svg = (vb, inner, label, attr = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${label}"${attr}>${inner}</svg>`;
const word = (w, ink, x, y, k) => `<path d="${w.d}" fill="${ink}" transform="translate(${f(x)} ${f(y)}) scale(${f(k)})"/>`;
export const symbolSvg = (ink, part, { size = 64, label = "Metrico symbol" } = {}) => svg("0 0 64 64", mark(ink, part, size <= 20), label, ` width="${size}" height="${size}"`);
// The name's x-height is set so that its ascenders stay inside the block of the mark.
export const horizontal = (ink, part, h = 40) => svg(`4 0 ${f(70 + W.en.w * 0.68)} 64`, mark(ink, part) + word(W.en, ink, 74, 50, 0.68), "Metrico", ` height="${h}"`);
export const arabic = (ink, part, h = 40) => { const k = 0.66, ww = W.ar.w * k; return svg(`0 -8 ${f(ww + 70)} 78`, word(W.ar, ink, 0, 50, k) + `<g transform="translate(${f(ww + 10)} 0)">${mark(ink, part)}</g>`, "متريكو", ` height="${h}"`); };
export const stacked = (ink, part, h = 120) => { const k = 0.42, ww = W.en.w * k; return svg(`0 0 ${f(ww)} 108`, `<g transform="translate(${f((ww - 64) / 2)} 0)">${mark(ink, part)}</g>` + word(W.en, ink, 0, 101, k), "Metrico", ` height="${h}"`); };
export const icon = (ground, ink, part, { size = 180, radius = 0.225, label = "Metrico app icon" } = {}) => {
  const small = size <= 20, z = small ? 1.24 : 1.7, o = f((64 * z - 64) / 2), s = f(64 * z);
  return svg(`${-o} ${-o} ${s} ${s}`, `<rect x="${-o}" y="${-o}" width="${s}" height="${s}" rx="${f(s * radius)}" fill="${ground}"/>${mark(ink, part, small)}`, label, ` width="${size}" height="${size}"`);
};
/** 1200 x 630 share image, all outlines so it needs no font. */
export const share = (ground, ink, part, lang = "en") => {
  const logo = lang === "en"
    ? `<g transform="translate(80 80) scale(1.7)">${mark(ink, part)}${word(W.en, ink, 74, 50, 0.68)}</g>`
    : `<g transform="translate(${f(1120 - (W.ar.w * 0.66 + 70) * 1.7)} 80) scale(1.7)">${word(W.ar, ink, 0, 50, 0.66)}<g transform="translate(${f(W.ar.w * 0.66 + 10)} 0)">${mark(ink, part)}</g></g>`;
  const line = lang === "en" ? word(W.tag, ink, 80, 530, 0.78) : word(W.tagAr, ink, 1120 - W.tagAr.w * 0.9, 530, 0.9);
  const big = `<g transform="translate(${lang === "en" ? 790 : 90} 120) scale(5)">${mark(ink, part)}</g>`;
  return svg("0 0 1200 630", `<rect width="1200" height="630" fill="${ground}"/>${big}${logo}${line}`, lang === "en" ? "Metrico. Know your share." : "متريكو. اعرف نصيبك", ` width="1200" height="630"`);
};
