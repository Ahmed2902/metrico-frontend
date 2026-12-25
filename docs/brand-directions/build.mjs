// node docs/brand-directions/build.mjs : writes index.html (one self-contained page) and the SVG files in svg/.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { TOKENS } from "./tokens.mjs";
import { contrast, report } from "./check.mjs";
import { symbol, wordmark, appIcon } from "./marks.mjs";
const here = new URL("./", import.meta.url), read = (f) => readFileSync(new URL(f, here));
const checks = report(), n = (v) => v.toLocaleString("en-US").replace("-", "\u2212");

const DIRS = [
  {
    k: "a", name: "What stays", mode: "dark", icon: { ground: "#0A0D10", ink: "#F1F5F8", part: "#6BCBFF" }, field: "#0A0D10", onField: "#F1F5F8", fieldMuted: "#A6B2BD",
    idea: "Every cost cuts a piece off your sales, and the brand is the piece that stays.",
    why: "Merchants see their sales every day. What they cannot see is what is left. This direction puts the leftover part first, everywhere, and it grows out of the blue and orange already on the landing page.",
    mark: "A solid m with one clean cut. The last leg is separate: it is the part you keep.",
    near: "Block m monograms are common in general. I do not know a well-known company that uses this detached, diagonally cut leg.",
    system: "The diagonal cut is the only device. It slices bars and frames and opens the space between cost and profit.",
    fonts: "Geist for Latin, Vazirmatn for Arabic", figures: "Geist has a table setting that gives every figure the same width. It must be switched on wherever amounts are shown.",
    tagline: "See what stays.", ar: "اعرف ما يتبقى لك", arLine: "بعت بـ 100,000 جنيه، وتبقّى لك 18,000.",
    voice: ["You sold EGP 100,000 so far this month. EGP 18,000 stayed.", "Pause the scarf ads. Each order costs more than it leaves."],
    accent: "Ice blue means yours: the kept part, the chosen page, the main button.",
    h1: "See what stays.", sub: "Metrico takes every cost out of your Shopify sales, shows the profit that is left, and tells you what to do next.",
  },
  {
    k: "b", name: "Double rule", mode: "light", icon: { ground: "#111111", ink: "#FFFFFF", part: "#FFFFFF" }, field: "#FFFFFF", onField: "#111111", fieldMuted: "#595959",
    idea: "Accountants draw two lines under a total when it is final, and that is the promise the brand makes.",
    why: "Metrico says Unknown instead of guessing. Here the lines carry that honesty: two lines under a finished total, one broken line under an estimate, and none under Unknown.",
    mark: "A square m standing on two rules. Under the wordmark, the rules run the full width, like a total at the foot of a page.",
    near: "Square m monograms are common in general. I do not know a well-known company that sets one on an accountant's double rule.",
    system: "Black, white and rules. The brand has no colour of its own, so any colour on a screen always means something.",
    fonts: "IBM Plex Sans for Latin, IBM Plex Sans Arabic for Arabic", figures: "Every figure in Plex already has the same width, so tables line up without any setting.",
    tagline: "A total you can sign.", ar: "رقم يمكنك أن توقّع عليه", arLine: "صافي الربح 18,000 جنيه. كل التكاليف مسجّلة.",
    voice: ["Net profit is EGP 18,000. Every cost is in, so this total is final.", "Delivery is Unknown for 14 orders. Add the courier invoice to close the total."],
    accent: "The accent is ink itself. It cannot be confused with good, bad or warning.",
    h1: "A total you can sign.", sub: "Metrico adds up your orders, costs and ads, names every source, and writes Unknown where a number is missing.",
  },
  {
    k: "c", name: "Nilometer", mode: "light", icon: { ground: "#2140B0", ink: "#FFFFFF", part: "#A9BBFF" }, field: "#2140B0", onField: "#FFFFFF", fieldMuted: "#D5DDFF",
    idea: "For centuries Egypt read the height of the Nile on a marked column to plan the year, and Metrico does the same for a shop.",
    why: "It is a real measuring tool from the country many of our merchants sell in: one column, one level, one decision. It gives Metrico a story of its own that is Egyptian without pyramids or ornament.",
    mark: "An m standing in water. The gap is the water line, the level being read.",
    near: "Round m monograms and wave marks both exist in general. I do not know a well-known company that cuts a water line through an m.",
    system: "A measured scale and one level line. Charts, progress and stock all read against marks, not against decoration.",
    fonts: "Alexandria for Latin and Arabic, drawn as one family", figures: "Alexandria has a table setting that gives every figure the same width. It must be switched on wherever amounts are shown.",
    tagline: "Read the level. Then act.", ar: "راقب منسوب ربحك", arLine: "الربح أعلى بـ 2,000 جنيه من الفترة نفسها الشهر الماضي.",
    voice: ["Profit is EGP 2,000 above this point last month.", "Linen shirts drop below the mark in 3 days. Order 40."],
    accent: "Lapis blue is the brand field and the main action. Pale blue is the water.",
    h1: "Read the level. Then act.", sub: "Metrico marks where your profit stands today, how far it has moved, and the next thing to do about it.",
  },
];
// One made-up month, used everywhere: 100,000 less 44,000, 22,000, 12,000 and 4,000 leaves 18,000.
const SPLIT = [["Cost of goods", 44000], ["Ad spend", 22000], ["Delivery", 12000], ["Payment fees", 4000], ["What is left", 18000]];
const DAYS = [900, 1100, 1400, 800, -300, 1200, 1700, 1500, 1300, 1900, 1600, 2000, 1800, 1100];
if (SPLIT.reduce((s, x) => s + x[1], 0) !== 100000 || DAYS.reduce((s, x) => s + x, 0) !== 18000) throw new Error("sample numbers do not add up");
// Keeps each short sentence whole when a line has to break.
const lines = (s) => s.split(/(?<=\.) /).map((x) => `<span class="nb">${x}</span>`).join(" ");
const vars = (t) => Object.entries(t).filter(([r]) => r !== "chart").map(([r, v]) => `--${r}:${v}`).join(";") + ";" + t.chart.map((v, i) => `--c${i + 1}:${v}`).join(";");
// Which chart colour each part of the split takes, so that what is left always wears the brand's lead colour.
const PART = { a: { light: [2, 5, 3, 4, 1], dark: [2, 4, 3, 5, 1] }, b: { light: [4, 2, 3, 5, 1], dark: [4, 2, 3, 5, 1] }, c: { light: [2, 4, 3, 5, 1], dark: [2, 4, 3, 5, 1] } };

const marks = (d) => {
  const i = d.icon, m = TOKENS[d.k];
  return `<div class="marks">
    <div class="icons">${[180, 32, 16].map((z) => `<figure>${appIcon(d.k, { ...i, size: z })}<figcaption>${z} px</figcaption></figure>`).join("")}</div>
    <div class="mono" style="background:#fff;color:#111">${wordmark(d.k, { height: 58 })}<span>${[64, 32, 16].map((z) => symbol(d.k, { size: z })).join("")}</span><small>One colour, on light</small></div>
    <div class="mono" style="background:#0D0F12;color:#fff">${wordmark(d.k, { height: 58 })}<span>${[64, 32, 16].map((z) => symbol(d.k, { size: z })).join("")}</span><small>One colour, on dark</small></div>
    <div class="mono" style="background:${m[d.mode].surface};color:${m[d.mode].text}">${wordmark(d.k, { height: 58, part: d.k === "b" ? undefined : m[d.mode].accent })}<span>${[64, 32, 16].map((z) => symbol(d.k, { size: z, part: d.k === "b" ? undefined : m[d.mode].accent })).join("")}</span><small>${d.k === "b" ? "The brand has no second colour" : "Two colours"}</small></div>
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
    <div class="tab"><table><tbody>${[["Net sales", 100000], ...SPLIT.slice(0, 4).map(([l, v]) => [l, -v])].map(([l, v]) => `<tr><th scope="row">${l}</th><td>${n(v)}</td></tr>`).join("")}<tr class="tot"><th scope="row">What is left</th><td><span>18,000</span></td></tr></tbody></table>
    <p class="ara small" lang="ar" dir="rtl">${d.arLine}</p></div>
  </div><p class="note">${d.fonts}. All are under the SIL Open Font License, so we may ship them. ${d.figures} Tables keep these figures in Arabic too, so both languages line up.</p>`;

const split = (k, mode) => `<div class="split">${SPLIT.map(([, v], i) => `<i style="flex-grow:${v / 1000};background:var(--c${PART[k][mode][i]})"></i>`).join("")}</div><ul class="key">${SPLIT.map(([l, v], i) => `<li><i style="background:var(--c${PART[k][mode][i]})"></i>${l}<b>${v / 1000}</b></li>`).join("")}</ul>`;
const chart = (k) => {
  const W = 560, H = 170, top = 10, zero = 142, s = (zero - top) / 2000, bw = W / DAYS.length;
  const y = (v) => zero - v * s;
  if (k === "c") {
    const pts = DAYS.map((v, i) => [i * bw + bw / 2, y(v)]);
    const line = pts.map(([x, yy], i) => (i ? "L" : "M") + `${x.toFixed(1)} ${yy.toFixed(1)}`).join("");
    const ticks = Array.from({ length: 21 }, (_, i) => `<path d="M0 ${(zero - i * 100 * s).toFixed(1)}h${i % 5 ? 6 : 14}" stroke="var(--muted)" stroke-width="1"/>`).join("");
    return `<svg viewBox="-20 0 ${W + 20} ${H}" preserveAspectRatio="none" aria-hidden="true"><g transform="translate(-20 0)">${ticks}</g><path d="${line}L${pts.at(-1)[0]} ${zero}L${pts[0][0]} ${zero}Z" fill="var(--accent)" opacity=".16"/><path d="${line}" fill="none" stroke="var(--accent)" stroke-width="3" vector-effect="non-scaling-stroke"/><path d="M0 ${zero}H${W}" stroke="var(--muted)" vector-effect="non-scaling-stroke"/></svg>`;
  }
  const bars = DAYS.map((v, i) => {
    const x = i * bw + bw * (k === "b" ? 0.3 : 0.16), w = bw * (k === "b" ? 0.4 : 0.68), a = Math.min(y(v), zero), h = Math.abs(v) * s;
    if (v < 0) return `<rect x="${x}" y="${zero}" width="${w}" height="${h}" fill="var(--bad)"/>`;
    if (k === "a") { const c = Math.min(12, h); return `<path d="M${x} ${a + c}L${x + w} ${a}V${zero}H${x}Z" fill="var(--accent)"/>`; }
    return i === DAYS.length - 1 ? `<rect x="${x + 1}" y="${a + 1}" width="${w - 2}" height="${h - 1}" fill="none" stroke="var(--text)" stroke-width="2" stroke-dasharray="4 3"/>` : `<rect x="${x}" y="${a}" width="${w}" height="${h}" fill="var(--text)"/>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${bars}<path d="M0 ${zero}H${W}" stroke="var(--muted)" vector-effect="non-scaling-stroke"/></svg>`;
};
const home = (d, mode) => `<figure class="app" style="${vars(TOKENS[d.k][mode])}" aria-label="The app's Home screen in ${mode}, with sample numbers"><div class="side">${wordmark(d.k, { height: 26, part: d.k === "b" ? undefined : TOKENS[d.k][mode].accent })}<ul>${["Home", "Advisor", "Ads", "Products", "Orders", "Finance"].map((x, i) => `<li${i ? "" : ' class="on"'}>${x}</li>`).join("")}</ul></div>
  <div class="main"><header><h4>Home</h4><span>1 to 14 November</span></header>
  <div class="kpis"><div><span>Net sales</span><strong>100,000</strong><em class="up">+4% on last period</em></div><div><span>Ad spend</span><strong>22,000</strong><em>Same as last period</em></div><div class="lead"><span>Net profit</span><strong><u>18,000</u></strong><em class="up">+2,000 on last period</em></div></div>
  <div class="chart"><p>Net profit by day, EGP</p>${chart(d.k)}${d.k === "b" ? '<small>A broken line marks an estimate. Today is not closed yet.</small>' : ""}</div>
  <div class="hundred"><p>Where each EGP 100 of sales goes</p>${split(d.k, mode)}</div></div></figure>`;

const heroArt = {
  a: `<div class="cut" role="img" aria-label="100,000 in sales with each cost cut away, leaving 18,000">${SPLIT.map(([l, v], i) => `<div class="p${i}" style="flex-grow:${v / 1000}"><i></i><span><b>${n(i === 4 ? v : -v)}</b>${l}</span></div>`).join("")}</div>`,
  b: `<table class="ledger"><tbody>${[["Net sales", "Shopify", 100000], ["Cost of goods", "Your costs", -44000], ["Ad spend", "Meta, TikTok, Google", -22000], ["Delivery", "Courier", -12000], ["Payment fees", "Gateway", -4000]].map(([l, s, v]) => `<tr><th scope="row">${l}</th><td>${s}</td><td>${n(v)}</td></tr>`).join("")}<tr class="sum"><th scope="row" colspan="2">Net profit, EGP</th><td><span>18,000</span></td></tr></tbody></table>`,
  c: `<div class="gauge" role="img" aria-label="A measuring column: profit stands at 18,000, above last month's 16,000"><svg viewBox="0 0 400 420" preserveAspectRatio="none" aria-hidden="true"><path d="M0 128Q50 112 100 128T200 128T300 128T400 128V420H0Z" fill="#A9BBFF" opacity=".34"/><path d="M0 128Q50 112 100 128T200 128T300 128T400 128" fill="none" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke"/></svg><div class="col">${Array.from({ length: 21 }, (_, i) => `<i${i % 5 ? "" : ' class="l"'}></i>`).join("")}</div><p class="now"><b>18,000</b>so far this month</p><p class="was"><b>16,000</b>this point last month</p><p class="nil"><b>0</b>break-even</p></div>`,
};
const hero = (d) => `<figure class="hero h${d.k}" aria-label="Landing page hero, with sample numbers"><nav>${wordmark(d.k, { height: 30, part: d.k === "a" ? d.icon.part : undefined })}<span><a>Product</a><a>Demo</a><a>Pricing</a></span></nav><div class="body"><div><h3>${lines(d.h1)}</h3><p>${d.sub}</p><p class="btns"><b>Install on Shopify</b><b class="q">View demo</b></p></div>${heroArt[d.k]}</div></figure>`;
const email = (d) => { const t = TOKENS[d.k].light, f = d.k === "a" ? { bg: d.field, on: d.onField, mu: d.fieldMuted } : { bg: d.field, on: d.onField, mu: d.fieldMuted }; return `<figure class="mail m${d.k}" style="${vars(t)}" aria-label="Report email header, with sample numbers"><div class="bar"><b>Your month so far: EGP 18,000 left</b><span>Metrico, reports@metrico.example</span></div><div class="top" style="background:${f.bg};color:${f.on}">${wordmark(d.k, { height: 30, part: d.k === "b" ? undefined : d.icon.part })}<span style="color:${f.mu}">1 to 14 November</span></div><div class="in"><p>Net profit, EGP</p><strong><u>18,000</u></strong><p>${d.voice[d.k === "c" ? 0 : d.k === "a" ? 0 : 0]}</p></div></figure>`; };
const shareArt = { a: `<div class="slab">${SPLIT.map(([, v]) => `<i style="flex-grow:${v / 1000}"></i>`).join("")}</div>`, b: `<div class="lines"><i></i><i></i></div>`, c: `<svg viewBox="0 0 1200 630" preserveAspectRatio="none" aria-hidden="true"><path d="M0 420Q100 385 200 420T400 420T600 420T800 420T1000 420T1200 420V630H0Z" fill="#A9BBFF" opacity=".34"/>${Array.from({ length: 22 }, (_, i) => `<path d="M1200 ${30 + i * 28}h${i % 5 ? -36 : -84}" stroke="#fff" stroke-width="4"/>`).join("")}</svg>` };
const share = (d) => `<figure class="share s${d.k}" aria-label="Share image" style="background:${d.field};color:${d.onField}">${shareArt[d.k]}${wordmark(d.k, { height: 60, part: d.k === "b" ? undefined : d.icon.part })}<p>${d.tagline}</p></figure>`;

const section = (d) => `<section id="${d.name.toLowerCase().replace(" ", "-")}" class="dir ${d.k} is-${d.mode}" style="${vars(TOKENS[d.k][d.mode])};--field:${d.field};--on:${d.onField};--fm:${d.fieldMuted}">
  <div class="band intro"><div><h2>${d.name}</h2><p class="idea">${d.idea}</p><p>${d.why}</p></div><div class="mk">${symbol(d.k, { size: 300, part: d.k === "b" ? undefined : d.icon.part })}</div></div>
  <div class="band"><h3 class="t">Symbol, wordmark and app icon</h3>${marks(d)}
  <h3 class="t">Landing hero</h3>${hero(d)}
  <h3 class="t">The top of Home in the app</h3><div class="apps">${home(d, "light")}${home(d, "dark")}</div>
  <h3 class="t">Report email and share image</h3><div class="pair">${email(d)}${share(d)}</div>
  <h3 class="t">Colour</h3>${palette(d)}
  <h3 class="t">Type and figures</h3>${type(d)}
  <h3 class="t">Voice</h3><div class="voice"><p class="tl">${lines(d.tagline)}</p>${d.voice.map((v) => `<p>${v}</p>`).join("")}</div></div></section>`;

const face = (family, file, weight, range) => `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${read(`fonts/${file}.woff2`).toString("base64")}) format("woff2");font-weight:${weight};font-display:swap${range ? `;unicode-range:${range}` : ""}}`;
const AR = "U+0600-06FF,U+200C-200F";
const fonts = [face("FA", "geist", "100 900"), face("FA", "geist-ar", "100 900", AR), face("FB", "plex", "100 700"), face("FB", "plex-ar-400", "400", AR), face("FB", "plex-ar-600", "600", AR), face("FC", "alexandria", "100 900"), face("FC", "alexandria-ar", "100 900", AR)].join("\n");
const top = `<header class="band head"><h1>Three brand directions for Metrico</h1><p>A proposal to choose from. Nothing in the app or on the site has changed. Every direction shows the same things in the same order, with the same made-up numbers.</p></header>
<nav class="trio" aria-label="Directions">${DIRS.map((d) => `<a class="${d.k}" href="#${d.name.toLowerCase().replace(" ", "-")}" style="background:${d.field};color:${d.onField}">${symbol(d.k, { size: 160, part: d.k === "b" ? undefined : d.icon.part })}<span><b>${d.name}</b>${d.tagline}</span></a>`).join("")}</nav>`;
const reco = `<section class="band reco" id="recommendation"><h2>My recommendation: What stays</h2><p>It says what merchants open Metrico for in three words, the cut m still reads at 16 pixels, and it grows out of the dark, blue and orange look already on the landing page, so it is the shortest way to one brand.</p><p>Whichever you choose, I would borrow one habit from Double rule: two lines under a finished total, a broken line under an estimate. Nilometer is the most memorable and the most Egyptian, and it is the better choice if you want the story to lead.</p></section>`;
const html = read("page.html").toString().replace("/*FONTS*/", () => fonts).replace("<!--BODY-->", () => top + DIRS.map(section).join("\n") + reco);
if (/[\u2013\u2014]/.test(html)) throw new Error("dash found");
writeFileSync(new URL("index.html", here), html);
mkdirSync(new URL("svg/", here), { recursive: true });
for (const d of DIRS) { const slug = d.name.toLowerCase().replace(" ", "-"), two = d.k === "b" ? undefined : TOKENS[d.k].light.accent, save = (f, s) => writeFileSync(new URL(`svg/${slug}-${f}.svg`, here), s.replace("<svg ", '<svg color="#111111" ') + "\n");
  save("symbol", symbol(d.k, { size: 64, title: "Metrico symbol" })); save("symbol-two-colour", symbol(d.k, { size: 64, title: "Metrico symbol", part: two })); save("symbol-16", symbol(d.k, { size: 16, title: "Metrico symbol" })); save("wordmark", wordmark(d.k, { height: 64 })); save("app-icon", appIcon(d.k, { ...d.icon, size: 180 })); }
console.log("index.html", Math.round(html.length / 1024), "KB");
