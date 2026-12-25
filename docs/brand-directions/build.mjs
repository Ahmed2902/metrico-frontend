// node docs/brand-directions/build.mjs : writes index.html (one self-contained page) and the SVG files in svg/.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { TOKENS } from "./tokens.mjs";
import { contrast, report } from "./check.mjs";
import { symbol, wordmark, appIcon, streams } from "./marks.mjs";
const here = new URL("./", import.meta.url), read = (f) => readFileSync(new URL(f, here));
const checks = report(), n = (v) => v.toLocaleString("en-US").replace("-", "\u2212");

const DIRS = [
  {
    k: "a", slug: "one-number", name: "One number", mode: "dark", ground: "Mainly dark", icon: { ground: "#08090A", ink: "#F5F6F7" },
    idea: "Everything a shop earns and spends runs together into one number you can trust.",
    why: "It shows what Metrico does before anyone reads a word, and it gives the streams already on the landing page a meaning.",
    mark: "Four streams close up into one solid bar. At 16 pixels it uses three, so the gaps stay open.",
    near: "Converging lines are used by some network and data companies. I do not know a well-known one with this shape.",
    system: "Streams on black, always ending in a number. No other decoration, and no brand colour.",
    fonts: "Host Grotesk for Latin, Vazirmatn for Arabic", figures: "Every figure in Host Grotesk already has the same width, so tables line up without any setting.",
    tagline: "Everything in. One number out.", ar: "كل حساباتك في رقم واحد", arLine: "بعت بـ 100,000 جنيه، وصافي ربحك 18,000.",
    voice: ["You sold EGP 100,000 so far this month. EGP 18,000 is profit.", "Pause the scarf ads. Each order costs more than it earns."],
    accent: "The accent is white on dark and black on light, so any colour on a screen always means something.",
    h1: "Everything in. One number out.", sub: "Metrico joins your Shopify orders, costs, ads and courier, and shows the profit that is really yours.",
  },
  {
    k: "b", slug: "solid-ground", name: "Solid ground", mode: "light", ground: "Mainly white", icon: { ground: "#FFFFFF", ink: "#111111" },
    idea: "Half solid, half still open: Metrico always shows which numbers are known and which are not.",
    why: "Metrico writes Unknown instead of guessing. This direction makes that honesty the brand.",
    mark: "A disc. The left half is solid, for what is known. The right half is a broken outline, for what is still missing.",
    near: "Half-filled discs are a common contrast icon. The broken right half is what sets this apart. I do not know a well-known company that uses it.",
    system: "One rule everywhere: solid means known, broken means estimated or missing. It works for bars, lines, frames and the logo.",
    fonts: "Hanken Grotesk for Latin, IBM Plex Sans Arabic for Arabic", figures: "Every figure in Hanken Grotesk already has the same width, so tables line up without any setting.",
    tagline: "Know what is solid.", ar: "اعرف الرقم المؤكد", arLine: "تكلفة التوصيل غير معروفة لعدد 14 طلبًا.",
    voice: ["Profit from orders with every cost in: EGP 18,000.", "Delivery is Unknown for 14 orders. Add the courier invoice to close the gap."],
    accent: "The accent is black on white and white on dark, so any colour on a screen always means something.",
    h1: "Know what is solid.", sub: "Metrico works out your real profit from real costs, and writes Unknown where a number is missing.",
  },
  {
    k: "c", slug: "your-share", name: "Your share", mode: "dark", ground: "Mainly dark, one blue", icon: { ground: "#0C0E12", ink: "#F4F5F7", part: "#6F9BFF" },
    idea: "Out of every 100 you sell, some part is yours, and Metrico sets that part apart.",
    why: "It turns profit into something a merchant can see and count, and the one blue on the screen always marks what is theirs.",
    mark: "A block of sales with one rounded corner lifted out. The corner is your share.",
    near: "Squares with a separate corner exist in general. I do not know a well-known company with this curved cut and lifted corner.",
    system: "Everything is counted in blocks. Grey blocks are costs. Blue blocks are yours.",
    fonts: "Alexandria for Latin and Arabic, drawn as one family", figures: "Alexandria has a table setting that gives every figure the same width. It must be switched on wherever amounts are shown.",
    tagline: "Know your share.", ar: "اعرف نصيبك", arLine: "من كل 100 جنيه مبيعات، نصيبك 18.",
    voice: ["Out of every EGP 100 you sold, EGP 18 is yours.", "Linen shirts leave you only EGP 9 of every 100. Check their delivery cost first."],
    accent: "Blue means yours: your profit, the chosen page, the main button.",
    h1: "Know your share.", sub: "See what is left from every sale after products, ads, delivery and fees, and what would make it bigger.",
  },
].map((d) => { const t = TOKENS[d.k][d.mode]; return { ...d, t, part: d.k === "c" ? t.accent : undefined }; });
// One made-up month, used everywhere: 100,000 less 44,000, 22,000, 12,000 and 4,000 leaves 18,000.
const SPLIT = [["Cost of goods", 44000], ["Ad spend", 22000], ["Delivery", 12000], ["Payment fees", 4000], ["Net profit", 18000]];
const DAYS = [900, 1100, 1400, 800, -300, 1200, 1700, 1500, 1300, 1900, 1600, 2000, 1800, 1100];
if (SPLIT.reduce((s, x) => s + x[1], 0) !== 100000 || DAYS.reduce((s, x) => s + x, 0) !== 18000) throw new Error("sample numbers do not add up");
// Keeps each short sentence whole when a line has to break.
const lines = (s) => s.split(/(?<=\.) /).map((x) => `<span class="nb">${x}</span>`).join(" ");
const vars = (t) => Object.entries(t).filter(([r]) => r !== "chart").map(([r, v]) => `--${r}:${v}`).join(";") + ";" + t.chart.map((v, i) => `--c${i + 1}:${v}`).join(";");
// Which chart colour each part of the split takes, so that what is left always wears the brand's lead colour.
const PART = { a: { light: [4, 2, 3, 5, 1], dark: [4, 2, 3, 5, 1] }, b: { light: [4, 2, 3, 5, 1], dark: [4, 2, 3, 5, 1] }, c: { light: [5, 2, 3, 4, 1], dark: [5, 2, 3, 4, 1] } };

const marks = (d) => {
  const mono = (bg, ink, label, part) => `<div class="mono" style="background:${bg};color:${ink}">${wordmark(d.k, { height: 58, part })}<span>${[64, 32, 16].map((z) => symbol(d.k, { size: z, part })).join("")}</span><small>${label}</small></div>`;
  const other = d.k === "c" ? mono(TOKENS.c.light.surface, TOKENS.c.light.text, "Two colours, on light", TOKENS.c.light.accent) : `<div class="mono crop" style="background:${d.t.surface};color:${d.t.text}">${symbol(d.k, { size: 420 })}<small>Large and cropped</small></div>`;
  return `<div class="marks">
    <div class="icons">${[180, 32, 16].map((z) => `<figure>${appIcon(d.k, { ...d.icon, size: z })}<figcaption>${z} px</figcaption></figure>`).join("")}</div>
    ${mono("#fff", "#111", "One colour, on light")}${mono("#0B0C0E", "#fff", "One colour, on dark")}${other}
  </div>
  <div class="cols"><p><b>The mark.</b> ${d.mark}</p><p><b>The system.</b> ${d.system}</p><p><b>Look-alikes.</b> ${d.near} This is from memory. It is not a trademark search.</p></div>`;
};
const ROLES = [["text", "Text"], ["muted", "Quiet text"], ["accent", "Accent"], ["good", "Good"], ["bad", "Bad"], ["warn", "Warning"], ["surface", "Surface"]];
const LIN = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
const MIX = { "Green-blind": [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]], "Red-blind": [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], "Blue-blind": [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]] };
const seen = (h, m) => { const c = LIN(h); return "#" + m.map((r) => Math.min(1, Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2]))).map((v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join(""); };
const palette = (d) => `<div class="pals">${["light", "dark"].map((m) => { const t = TOKENS[d.k][m]; return `<div class="pal" style="${vars(t)}">
    <h4>${m === "light" ? "Light" : "Dark"}</h4>
    <ul>${ROLES.map(([r, label]) => `<li><i style="background:${t[r]}"></i><b style="color:${r === "surface" ? t.text : t[r]}">${label}</b><code>${t[r]}</code><span>${r === "surface" ? "" : contrast(t[r], t.surface).toFixed(1) + ":1"}</span></li>`).join("")}</ul>
    <div class="cvd"><div><span>Chart colours</span>${t.chart.map((c) => `<i style="background:${c}"></i>`).join("")}</div>${Object.entries(MIX).map(([label, x]) => `<div><span>${label}</span>${t.chart.map((c) => `<i style="background:${seen(c, x)}"></i>`).join("")}</div>`).join("")}</div>
  </div>`; }).join("")}</div>
  <p class="note">${d.accent} The numbers are each colour's contrast as text on the surface; the lowest here is ${Math.min(checks[d.k + "-light"].lowest, checks[d.k + "-dark"].lowest).toFixed(1)}:1. Good, bad and warning always come with a sign or a word as well.</p>`;
const type = (d) => `<div class="type">
    <div class="big"><p class="lat">${lines(d.tagline)}</p><p class="ara" lang="ar" dir="rtl">${d.ar}</p></div>
    <div class="tab"><table><tbody>${[["Net sales", 100000], ...SPLIT.slice(0, 4).map(([l, v]) => [l, -v])].map(([l, v]) => `<tr><th scope="row">${l}</th><td>${n(v)}</td></tr>`).join("")}<tr class="tot"><th scope="row">Net profit</th><td><span>18,000</span></td></tr></tbody></table>
    <p class="ara small" lang="ar" dir="rtl">${d.arLine}</p></div>
  </div><p class="note">${d.fonts}. All are under the SIL Open Font License, so we may ship them. ${d.figures} Tables keep these figures in Arabic too, so both languages line up.</p>`;

const split = (k, mode) => `<div class="split">${SPLIT.map(([, v], i) => `<i style="flex-grow:${v / 1000};background:var(--c${PART[k][mode][i]})"></i>`).join("")}</div><ul class="key">${SPLIT.map(([l, v], i) => `<li><i style="background:var(--c${PART[k][mode][i]})"></i>${l}<b>${v / 1000}</b></li>`).join("")}</ul>`;
const chart = (k) => {
  const W = 560, H = 170, top = 10, zero = 142, s = (zero - top) / 2000, bw = W / DAYS.length, y = (v) => zero - v * s, base = `<path d="M0 ${zero}H${W}" stroke="var(--muted)" vector-effect="non-scaling-stroke"/>`;
  const svg = (inner) => `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${inner}${base}</svg>`;
  if (k === "a") {
    const pts = DAYS.map((v, i) => [(i * W) / (DAYS.length - 1), y(v)]);
    const line = pts.map(([x, yy], i) => { if (!i) return `M${x} ${f1(yy)}`; const [px, py] = pts[i - 1], m = (px + x) / 2; return `C${f1(m)} ${f1(py)} ${f1(m)} ${f1(yy)} ${f1(x)} ${f1(yy)}`; }).join("");
    return svg(`<path d="${line}L${W} ${zero}L0 ${zero}Z" fill="var(--accent)" opacity=".1"/><path d="${line}" fill="none" stroke="var(--accent)" stroke-width="3" vector-effect="non-scaling-stroke"/>`);
  }
  return svg(DAYS.map((v, i) => {
    const x = i * bw + bw * 0.18, w = bw * 0.64, a = Math.min(y(v), zero), h = Math.abs(v) * s;
    if (k === "c") return Array.from({ length: Math.abs(v) / 100 }, (_, n) => `<rect x="${f1(x)}" y="${f1(v < 0 ? zero + n * 100 * s : zero - (n + 1) * 100 * s)}" width="${f1(w)}" height="${f1(100 * s - 1.6)}" fill="var(--${v < 0 ? "bad" : "accent"})"/>`).join("");
    if (v < 0) return `<rect x="${f1(x)}" y="${zero}" width="${f1(w)}" height="${f1(h)}" fill="var(--bad)"/>`;
    return i === DAYS.length - 1 ? `<rect x="${f1(x + 1)}" y="${f1(a + 1)}" width="${f1(w - 2)}" height="${f1(h - 1)}" fill="none" stroke="var(--text)" stroke-width="2" stroke-dasharray="5 4"/>` : `<rect x="${f1(x)}" y="${f1(a)}" width="${f1(w)}" height="${f1(h)}" fill="var(--text)"/>`;
  }).join(""));
};
const f1 = (v) => +v.toFixed(1);
const partOf = (d, mode) => (d.k === "c" ? TOKENS.c[mode].accent : undefined);
const home = (d, mode) => `<figure class="app" style="${vars(TOKENS[d.k][mode])}" aria-label="The app's Home screen in ${mode}, with sample numbers"><div class="side">${wordmark(d.k, { height: 26, part: partOf(d, mode) })}<ul>${["Home", "Advisor", "Ads", "Products", "Orders", "Finance"].map((x, i) => `<li${i ? "" : ' class="on"'}>${x}</li>`).join("")}</ul></div>
  <div class="main"><header><h4>Home</h4><span>1 to 14 November</span></header>
  <div class="kpis"><div><span>Net sales</span><strong>100,000</strong><em class="up">+4% on last period</em></div><div><span>Ad spend</span><strong>22,000</strong><em>Same as last period</em></div><div class="lead"><span>Net profit</span><strong>18,000</strong><em class="up">+2,000 on last period</em></div></div>
  <div class="chart"><p>Net profit by day, EGP</p>${chart(d.k)}${{ a: "", b: "<small>The broken bar is an estimate. Today is not closed yet.</small>", c: "<small>Each block is EGP 100 of profit. Red blocks are a loss.</small>" }[d.k]}</div>
  <div class="hundred"><p>Where each EGP 100 of sales goes</p>${split(d.k, mode)}</div></div></figure>`;

// The streams: what came in and each cost run together into the profit.
const FLOW = [["Sales", 100000], ["Cost of goods", -44000], ["Ads", -22000], ["Delivery and fees", -16000]];
if (FLOW.reduce((s, x) => s + x[1], 0) !== 18000) throw new Error("streams do not add up");
const flowArt = (id) => `<svg viewBox="0 0 1200 400" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".16"/><stop offset=".45" stop-color="currentColor" stop-opacity=".5"/><stop offset=".72" stop-color="currentColor"/></linearGradient></defs><g fill="url(#${id})"><path d="${streams([50, 150, 250, 350], 60, 30, 150, 860, { from: 0, to: 1200, mid: 200 }).join("")}"/></g></svg>`;
// One hundred blocks: the first 82 are costs, and the last 18 sit in the corner that is lifted out.
const blocks = () => {
  const cost = [], mine = [], shade = [[44, 0.2], [22, 0.34], [12, 0.52], [4, 0.75]];
  for (let r = 0; r < 10; r += 1) for (let c = 0; c < 10; c += 1) (c >= 4 && r < 3 ? mine : cost).push([c, r]);
  // Fill order runs along the rows from the bottom, so each cost is one patch.
  cost.sort((p, q) => q[1] - p[1] || p[0] - q[0]);
  const spare = 18 - mine.length; if (spare > 0) throw new Error("too few corner blocks");
  let n = 0; const cells = cost.concat(mine.splice(18)).map(([c, r]) => { let k = n; n += 1; const o = shade.find(([count]) => (k < count ? true : ((k -= count), false))); return `<rect x="${c * 40}" y="${r * 40 + 24}" width="36" height="36" fill="currentColor" opacity="${o[1]}"/>`; });
  return `<svg viewBox="0 0 420 424" aria-hidden="true">${cells.join("")}${mine.map(([c, r]) => `<rect x="${c * 40 + 24}" y="${r * 40}" width="36" height="36" fill="var(--accent)"/>`).join("")}</svg>`;
};
const heroArt = {
  a: () => `<div class="flow" role="img" aria-label="Sales and three groups of costs run together into a net profit of 18,000"><ul>${FLOW.map(([l, v]) => `<li><b>${n(v)}</b>${l}</li>`).join("")}</ul>${flowArt("fa")}<p><b>18,000</b>net profit, EGP</p></div>`,
  b: () => `<div class="disc" role="img" aria-label="Known: 18,000 net profit. Unknown: delivery cost for 14 orders.">${symbol("b", { size: 520 })}<p class="k"><b>18,000</b>profit, every cost known</p><p class="u"><b>14</b>orders, delivery cost Unknown</p></div>`,
  c: () => `<div class="hund" role="img" aria-label="One hundred blocks: 82 are costs and 18, set apart in blue, are profit">${blocks()}<ul><li class="of">Every EGP 100 you sell</li>${SPLIT.map(([l, v], i) => `<li${i === 4 ? ' class="mine"' : ""}><b>${v / 1000}</b>${i === 4 ? "is yours" : l.toLowerCase()}</li>`).join("")}</ul></div>`,
};
const hero = (d) => `<figure class="hero h${d.k}" aria-label="Landing page hero, with sample numbers"><nav>${wordmark(d.k, { height: 30, part: d.part })}<span><a>Product</a><a>Demo</a><a>Pricing</a></span></nav><div class="body"><div><h3>${lines(d.h1)}</h3><p>${d.sub}</p><p class="btns"><b>Install on Shopify</b><b class="q">View demo</b></p></div>${heroArt[d.k]()}</div></figure>`;
const email = (d) => `<figure class="mail m${d.k}" style="${vars(TOKENS[d.k].light)}" aria-label="Report email header, with sample numbers"><div class="bar"><b>Your month so far: EGP 18,000 profit</b><span>Metrico, reports@metrico.example</span></div><div class="top" style="background:${d.t.bg};color:${d.t.text}">${wordmark(d.k, { height: 30, part: d.part })}<span style="color:${d.t.muted}">1 to 14 November</span></div><div class="in"><p>Net profit, EGP</p><strong>18,000</strong><p>${d.voice[0]}</p></div></figure>`;
const share = (d, mode) => { const t = TOKENS[d.k][mode]; return `<figure class="share s${d.k}" aria-label="Share image, ${mode}" style="${vars(t)};background:${t.bg};color:${t.text}"><div class="art">${d.k === "a" ? flowArt("s" + mode) : symbol(d.k, { size: 600, part: partOf(d, mode) })}</div>${wordmark(d.k, { height: 60, part: partOf(d, mode) })}<p>${lines(d.tagline)}</p></figure>`; };

const section = (d) => `<section id="${d.slug}" class="dir ${d.k} is-${d.mode}" style="${vars(d.t)}">
  <div class="band intro"><div><h2>${d.name}</h2><p class="idea">${d.idea}</p><p>${d.why}</p></div><div class="mk">${symbol(d.k, { size: 300, part: d.part })}</div></div>
  <div class="band"><h3 class="t">Symbol, wordmark and app icon</h3>${marks(d)}
  <h3 class="t">Landing hero</h3>${hero(d)}
  <h3 class="t">The top of Home in the app</h3><div class="apps">${home(d, "light")}${home(d, "dark")}</div>
  <h3 class="t">Report email and share image</h3><div class="pair">${email(d)}${share(d, d.mode)}${share(d, d.mode === "dark" ? "light" : "dark")}</div>
  <h3 class="t">Colour</h3>${palette(d)}
  <h3 class="t">Type and figures</h3>${type(d)}
  <h3 class="t">Voice</h3><div class="voice"><p class="tl">${lines(d.tagline)}</p>${d.voice.map((v) => `<p>${v}</p>`).join("")}</div></div></section>`;

const face = (family, file, weight, range) => `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${read(`fonts/${file}.woff2`).toString("base64")}) format("woff2");font-weight:${weight};font-display:swap${range ? `;unicode-range:${range}` : ""}}`;
const AR = "U+0600-06FF,U+200C-200F";
const fonts = [face("FA", "host", "300 800"), face("FA", "vazirmatn-ar", "100 900", AR), face("FB", "hanken", "100 900"), face("FBA", "plex-ar-400", "400", AR), face("FBA", "plex-ar-600", "600", AR), face("FC", "alexandria", "100 900"), face("FC", "alexandria-ar", "100 900", AR)].join("\n");
const top = `<header class="band head"><h1>Three new directions for Metrico</h1><p>White or near-black, and no letter M. Nothing in the app or on the site has changed. All numbers are made up.</p></header>
<nav class="trio" aria-label="Directions">${DIRS.map((d) => `<a class="${d.k}" href="#${d.slug}" style="background:${d.t.bg};color:${d.t.text}"><span class="g">${d.ground}</span>${symbol(d.k, { size: 220, part: d.part })}<span><b>${d.name}</b>${d.tagline}</span></a>`).join("")}</nav>`;
const reco = `<section class="band reco" id="recommendation"><h2>My recommendation: One number</h2><p>It is the darkest and quietest of the three, it explains the product in one picture, and it fits the dark landing page with streams that is live today. Your share is the better choice if you want one colour people remember. Solid ground is the one to take if you want Metrico to be white.</p></section>`;
const html = read("page.html").toString().replace("/*FONTS*/", () => fonts).replace("<!--BODY-->", () => (top + DIRS.map(section).join("\n") + reco).replace(/EGP (?=\d)/g, "EGP\u00a0"));
if (/[\u2013\u2014]/.test(html)) throw new Error("dash found");
writeFileSync(new URL("index.html", here), html);
mkdirSync(new URL("svg/", here), { recursive: true });
for (const d of DIRS) {
  const save = (f, x) => writeFileSync(new URL(`svg/${d.slug}-${f}.svg`, here), x.replace("<svg ", '<svg color="#111111" ') + "\n");
  save("symbol", symbol(d.k, { title: "Metrico symbol" })); save("symbol-16", symbol(d.k, { size: 16, title: "Metrico symbol" })); save("wordmark", wordmark(d.k, { height: 64 })); save("app-icon", appIcon(d.k, { ...d.icon, size: 180 }));
  if (d.k === "c") save("symbol-two-colour", symbol(d.k, { title: "Metrico symbol", part: TOKENS.c.light.accent }));
}
console.log("index.html", Math.round(html.length / 1024), "KB");
