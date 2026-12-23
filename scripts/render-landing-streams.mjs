// Draws the landing page's light streams and writes public/streams/*.webp.
// Usage: node scripts/render-landing-streams.mjs   (needs the Playwright browser)
// Seven streams of fine threads, one for each source the page names (HeroSources.tsx): ad spend in orange from the left, orders and cash in blue
// from the right. They gather in the middle, where the page puts the app. Two fainter ones underneath fill the sides of the app.
// Drawn from a fixed seed, so the picture is ours, repeatable, and a plain still image on the page.
import { mkdirSync, statSync } from "node:fs";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const OUT = process.env.STREAMS_OUT ?? "public/streams";
mkdirSync(OUT, { recursive: true });

/* Runs in the browser: returns a PNG data URL. */
function draw({ w, h, seed }) {
  let s = seed;
  const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r = (a, b) => a + (b - a) * rnd(), g3 = () => (rnd() + rnd() + rnd()) / 1.5 - 1;
  const out = Object.assign(document.createElement("canvas"), { width: w, height: h }), main = out.getContext("2d");
  main.fillStyle = "#000"; main.fillRect(0, 0, w, h);
  const layer = (blur, alpha, paint) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d"); g.globalCompositeOperation = "lighter"; g.lineCap = "round"; paint(g); main.save(); main.globalCompositeOperation = "lighter"; main.globalAlpha = alpha; main.filter = blur ? `blur(${blur}px)` : "none"; main.drawImage(c, 0, 0); main.restore(); };
  const cx = w / 2, cy = h * 0.6;
  const blue = [[37, 99, 235], [64, 140, 255], [120, 190, 255]], warm = [[214, 82, 22], [255, 138, 46], [255, 178, 110]];
  // One ribbon: a bundle of threads that share a path and fan apart towards the edge of the picture.
  const ribbon = (g, side, y0, bend, color, n, spread, a) => {
    for (let i = 0; i < n; i++) {
      const k = g3(), x0 = side < 0 ? -60 : w + 60, sy = y0 + k * spread, ex = cx + side * r(20, w * 0.2), ey = cy + k * 26 + r(-10, 10), c = color[Math.min(2, Math.floor(Math.abs(rnd() * 1.5 + (1 - Math.abs(k)) * 1.2)))];
      const p1x = x0 - side * w * r(0.15, 0.2), p1y = sy + bend * h + k * spread * 0.5, p2x = cx + side * w * r(0.24, 0.3), p2y = ey - bend * h * 0.55 + k * spread * 0.35;
      const f = g.createLinearGradient(x0, 0, ex, 0), t = a * r(0.25, 1) * (1.1 - Math.abs(k)), q = (o) => `rgba(${c[0]},${c[1]},${c[2]},${o})`, mid = r(0.45, 0.8);
      f.addColorStop(0, q(t * 0.12)); f.addColorStop(mid * 0.6, q(t * 0.55)); f.addColorStop(mid, q(t)); f.addColorStop(1, q(0));
      g.strokeStyle = f; g.lineWidth = r(0.6, 2.1); g.beginPath(); g.moveTo(x0, sy); g.bezierCurveTo(p1x, p1y, p2x, p2y, ex, ey); g.stroke();
    }
  };
  const all = (g, dense, a) => { const keep = s; s = seed;
    [[0.13, 0.01, 1.1], [0.3, -0.01, 1.1], [0.46, -0.03, 1.1], [0.86, -0.08, 0.6]].forEach(([y, b, m]) => ribbon(g, -1, h * y, b, warm, Math.round(dense * m), h * 0.048, a));
    [[0.005, 0.05, 1], [0.18, 0.02, 1], [0.32, -0.01, 1], [0.475, -0.035, 1], [0.86, -0.08, 0.6]].forEach(([y, b, m]) => ribbon(g, 1, h * y, b, blue, Math.round(dense * m), h * 0.048, a)); s = keep; };
  const glow = (g, x, y, rx, ry, c, a) => { g.save(); g.translate(x, y); g.scale(1, ry / rx); const k = g.createRadialGradient(0, 0, 0, 0, 0, rx); k.addColorStop(0, `rgba(${c},${a})`); k.addColorStop(0.45, `rgba(${c},${a * 0.35})`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); };
  layer(0, 1, (g) => { glow(g, cx - w * 0.24, cy, w * 0.34, h * 0.34, "196,74,22", 0.34); glow(g, cx + w * 0.24, cy, w * 0.34, h * 0.34, "30,86,220", 0.42); });
  layer(26, 0.95, (g) => all(g, 70, 0.8)); layer(6, 0.75, (g) => all(g, 60, 0.6)); layer(0, 1, (g) => all(g, 95, 0.5));
  // Bright grains travelling along the threads.
  layer(1, 1, (g) => { for (let i = 0; i < 90; i++) { const side = rnd() < 0.5 ? -1 : 1, d = r(0.14, 0.48), x = cx + side * w * d, y = cy + g3() * h * (0.06 + d * 0.62); g.fillStyle = side < 0 ? `rgba(255,214,160,${r(0.2, 0.8)})` : `rgba(190,220,255,${r(0.2, 0.8)})`; g.beginPath(); g.arc(x, y, r(0.7, 2.2), 0, 7); g.fill(); } });
  // Dark behind the headline, and black at the very top and bottom so the picture joins the page.
  const dark = main.createRadialGradient(cx, h * 0.25, 0, cx, h * 0.25, w * 0.36); dark.addColorStop(0, "rgba(0,0,0,0.92)"); dark.addColorStop(0.6, "rgba(0,0,0,0.6)"); dark.addColorStop(1, "rgba(0,0,0,0)"); main.fillStyle = dark; main.fillRect(0, 0, w, h);
  const edge = main.createLinearGradient(0, 0, 0, h); [[0, 1], [0.22, 0.15], [0.35, 0], [0.74, 0], [1, 1]].forEach(([k, a]) => edge.addColorStop(k, `rgba(0,0,0,${a})`)); main.fillStyle = edge; main.fillRect(0, 0, w, h);
  return out.toDataURL("image/png");
}

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH, args: ["--no-sandbox"] } : {});
const page = await browser.newPage();
const png = Buffer.from((await page.evaluate(draw, { w: 2400, h: 1400, seed: 7 })).split(",")[1], "base64");
for (const [name, width] of [["streams", 2000], ["streams-small", 1000]]) {
  const file = `${OUT}/${name}.webp`;
  await sharp(png).resize({ width }).webp({ quality: 58, effort: 6 }).toFile(file);
  console.log(file, `${Math.round(statSync(file).size / 1024)} KB`);
}
await browser.close();
