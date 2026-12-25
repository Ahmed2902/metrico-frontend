// node docs/brand/build.mjs : writes index.html (one self-contained page) and the logo files in assets/.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { THEMES, contrast, check } from "./check.mjs";
import { W, C, corner, BLOCK, CORNER, mark, symbolSvg, wordmark, horizontal, arabic, stacked, icon, share } from "./brand.mjs";
const here = new URL("./", import.meta.url);
const roles = (t) => ({ bg: t.canvas, surface: t.card, line: t.border, text: t.text, muted: t["text-muted"], accent: t.accent, onAccent: t["on-accent"], good: t.success, bad: t.danger, warn: t.warning });
const T = { light: roles(THEMES.light), dark: roles(THEMES.dark) };
const L = T.light, D = T.dark;
const COSTS = Object.fromEntries(Object.entries(THEMES).map(([m, t]) => [m, [1, 2, 3, 4].map((i) => t[`cost-${i}`])]));
const SPLIT = [["Cost of goods", "تكلفة البضاعة", 44000], ["Ad spend", "الإعلانات", 22000], ["Delivery", "التوصيل", 12000], ["Payment fees", "رسوم الدفع", 4000], ["Your share", "نصيبك", 18000]];
const DAYS = [900, 1100, 1400, 800, -300, 1200, 1700, 1500, 1300, 1900, 1600, 2000, 1800, 1100];
if (SPLIT.reduce((s, x) => s + x[2], 0) !== 100000 || DAYS.reduce((s, x) => s + x, 0) !== 18000) throw new Error("sample numbers do not add up");
const vars = (m) => Object.entries(T[m]).map(([r, v]) => `--${r}:${v}`).join(";") + ";" + COSTS[m].map((v, i) => `--k${i + 1}:${v}`).join(";");

/* 1. construction */
const construction = () => {
  const grid = Array.from({ length: 17 }, (_, i) => `M${i * 4} 0V64M0 ${i * 4}H64`).join("");
  const thin = (d, dash = "") => `<path d="${d}" fill="none" stroke="${D.accent}" stroke-width=".35"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
  const t = (x, y, s, a = "middle") => `<text x="${x}" y="${y}" font-size="2.6" text-anchor="${a}" fill="${D.muted}">${s}</text>`;
  return `<svg viewBox="-12 -9 96 81" role="img" aria-label="The mark on a 64 unit grid: a square 56 units wide, a corner of radius 24, and a gap 8 units wide">
    <path d="${grid}" stroke="${D.line}" stroke-width=".2" fill="none"/>${mark("rgba(244,245,247,.9)", C.silver)}
    ${thin("M60 4L43 21M60 4L37.4 26.6", "1.2 1")}${thin("M58.5 4h3M60 2.5v3")}${t(62, 14, "corner 24", "start")}${t(62, 36, "cut 32", "start")}${t(62, 40, "gap 8", "start")}
    ${thin("M4 66H60M4 64.5v3M60 64.5v3")}${t(32, 70, "square, 56")}${thin("M-4 4V60M-5.5 4h3M-5.5 60h3")}${t(-6, 33, "56", "end")}${thin("M36 -4H60M36 -5.5v3M60 -5.5v3")}${t(48, -5.2, "24")}
  </svg>`;
};
/* 3. blocks: one hundred of them, 18 lifted */
const hundred = (mode, unit = "") => {
  const cost = [], mine = [];
  for (let r = 0; r < 10; r += 1) for (let c = 0; c < 10; c += 1) (c >= 4 && r < 3 ? mine : cost).push([c, r]);
  cost.sort((p, q) => q[1] - p[1] || p[0] - q[0]);
  const counts = SPLIT.slice(0, 4).map((x) => x[2] / 1000);
  let i = 0;
  const cells = counts.flatMap((count, k) => Array.from({ length: count }, () => { const [c, r] = cost[i++]; return `<rect x="${c * 40}" y="${r * 40 + 24}" width="36" height="36" fill="${COSTS[mode][k]}"/>`; }));
  if (i !== cost.length || mine.length !== 18) throw new Error("blocks do not add up");
  return `<svg viewBox="0 0 420 424" role="img" aria-label="100 blocks: 82 are costs and 18 are your share${unit}">${cells.join("")}${mine.map(([c, r]) => `<rect x="${c * 40 + 24}" y="${r * 40}" width="36" height="36" fill="${T[mode].accent}"/>`).join("")}</svg>`;
};
const legend = (ar = false) => `<ul class="legend">${SPLIT.map((x, i) => `<li><i style="background:var(--${i === 4 ? "accent" : "k" + (i + 1)})"></i>${x[ar ? 1 : 0]}<b>${x[2] / 1000}</b></li>`).join("")}</ul>`;
const bar = () => `<div class="bar">${SPLIT.map((x, i) => `<i style="flex-grow:${x[2] / 1000};background:var(--${i === 4 ? "accent" : "k" + (i + 1)})"></i>`).join("")}</div>`;
const columns = (rtl = false) => {
  const bw = 40, zero = 150, list = rtl ? [...DAYS].reverse() : DAYS;
  return `<svg class="cols14" viewBox="0 0 560 172" preserveAspectRatio="none" role="img" aria-label="Profit by day for 14 days, one of them a loss">${list.map((v, i) => Array.from({ length: Math.abs(v) / 100 }, (_, j) => `<rect x="${i * bw + 7}" y="${+(v < 0 ? zero + 1 + j * 7 : zero - (j + 1) * 7).toFixed(1)}" width="26" height="5.4" fill="var(--${v < 0 ? "bad" : "accent"})"/>`).join("")).join("")}<path d="M0 ${zero}H560" stroke="var(--muted)" vector-effect="non-scaling-stroke"/></svg>`;
};
/* app screens */
const tiles = (ar) => `<div class="tiles">${[[ar ? "صافي المبيعات" : "Net sales", "100,000", ar ? "أعلى 4% عن الفترة السابقة" : "+4% on last period", "good"], [ar ? "الإعلانات" : "Ad spend", "22,000", ar ? "مثل الفترة السابقة" : "Same as last period", ""], [ar ? "نصيبك" : "Your share", "18,000", ar ? "أعلى 2,000 عن الفترة السابقة" : "+2,000 on last period", "good"]].map(([l, v, c, k], i) => `<div class="tile${i === 2 ? " mine" : ""}"><span>${l}</span><strong><bdi>${v}</bdi></strong><em class="${k}">${c}</em></div>`).join("")}</div>`;
const NAV = { en: ["Home", "Advisor", "Ads", "Products", "Orders", "Finance"], ar: ["الرئيسية", "المستشار", "الإعلانات", "المنتجات", "الطلبات", "المالية"] };
const desktop = (mode) => `<figure class="screen desk" style="${vars(mode)}" aria-label="The app's Home on a desktop in ${mode}, with sample numbers"><div class="side">${horizontal(T[mode].text, corner(mode), 26)}<ul>${NAV.en.map((x, i) => `<li${i ? "" : ' class="on"'}>${x}</li>`).join("")}</ul></div>
  <div class="main"><header><h4>Home</h4><span>1 to 14 November</span></header>${tiles(false)}<div><p>Your share by day, EGP</p>${columns()}<small>One block is EGP 100. Red blocks are a loss.</small></div><div><p>Where each EGP 100 of sales goes</p>${bar()}${legend()}</div></div></figure>`;
const phone = (ar, mode) => `<figure class="screen phone" style="${vars(mode)}"${ar ? ' dir="rtl" lang="ar"' : ""} aria-label="The app's Home on a phone in ${ar ? "Arabic" : "English"}, with sample numbers"><div class="pbar">${(ar ? arabic : horizontal)(T[mode].text, corner(mode), 24)}<span>${ar ? "١٤ نوفمبر".replace("١٤", "14") : "14 November"}</span></div>
  <div class="main"><div class="big"><span>${ar ? "نصيبك هذا الشهر، جنيه" : "Your share this month, EGP"}</span><strong><bdi>18,000</bdi></strong><em class="good">${ar ? "من كل 100 جنيه مبيعات، نصيبك 18" : "18 of every 100 you sold"}</em></div>${bar()}${legend(ar)}<div><p>${ar ? "نصيبك يوميًا" : "Your share by day"}</p>${columns(ar)}</div>
  <div class="note warn"><b>${ar ? "تكلفة التوصيل غير معروفة" : "Delivery cost is Unknown"}</b>${ar ? "14 طلبًا بلا فاتورة شحن." : "14 orders have no courier invoice."}</div><p class="btn">${ar ? "أضف الفاتورة" : "Add the invoice"}</p></div></figure>`;

const specimen = (bg, inner, label, cls = "") => `<figure class="spec ${cls}" style="background:${bg}"><div>${inner}</div><figcaption style="color:${bg === C.paper || bg === L.surface ? L.muted : bg === C.blue ? "#fff" : D.muted}">${label}</figcaption></figure>`;
const wrong = (art, label) => `<figure class="wrong">${art}<figcaption>${label}</figcaption></figure>`;
const raw = (inner, vb = "-6 -6 76 76") => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
const swatches = (mode) => `<div class="pal" style="${vars(mode)}"><h3>${mode === "light" ? "Light" : "Dark"}</h3><ul>${[["bg", "Ground"], ["surface", "Surface"], ["line", "Line"], ["text", "Text"], ["muted", "Quiet text"], ["accent", "Yours (blue)"], ["onAccent", "Text on blue"], ["good", "Good"], ["bad", "Bad"], ["warn", "Warning"]].map(([r, label]) => { const t = T[mode], ratio = ["text", "muted", "accent", "good", "bad", "warn"].includes(r) ? Math.min(contrast(t[r], t.bg), contrast(t[r], t.surface)) : r === "onAccent" ? contrast(t.onAccent, t.accent) : 0; if (ratio && ratio < 4.5) throw new Error(`${mode} ${r} is only ${ratio.toFixed(2)}:1`); return `<li><i style="background:${t[r]}"></i><span>${label}</span><code>${t[r]}</code><small>${ratio ? ratio.toFixed(1) + ":1" : ""}</small></li>`; }).join("")}</ul>
  <h4>Cost greys</h4><div class="greys">${COSTS[mode].map((c, i) => `<div><i style="background:${c}"></i><code>${c}</code><span>${SPLIT[i][0]}</span></div>`).join("")}</div></div>`;
const checked = check();
if (Object.values(checked).some((v) => v.low[0] < 4.5)) throw new Error("a text pair is under 4.5:1");

const body = `
<header class="band head">${horizontal(D.text, C.silver, 76)}<h1>Know your share.</h1><p class="ar" lang="ar" dir="rtl">اعرف نصيبك</p><p>The final kit for Your share. The app, the site and the Shopify listing have not changed yet. All numbers are made up.</p></header>

<section class="band"><h2>The mark</h2><div class="two"><div class="grid-art">${construction()}</div><div><p class="lead">One block of sales. One corner of it is yours.</p><p>A square of 56 units on a 64 grid, cut by a curved gap. The corner stays exactly where it was, so the two pieces read as one block and never as an arrow or an open window.</p><p>The logo is black, white and silver only: the corner is silver. In one colour, the whole mark takes that colour.</p><div class="sizes">${[180, 32, 24, 16].map((z) => `<figure>${symbolSvg(D.text, C.silver, { size: z })}<figcaption>${z} px</figcaption></figure>`).join("")}</div><div class="sizes onwhite">${[180, 32, 24, 16].map((z) => `<figure>${symbolSvg(C.ink, C.ink, { size: z })}<figcaption>${z} px</figcaption></figure>`).join("")}</div><p class="quiet">The same drawing at every size. At 16 px the gap is 2 pixels.</p></div></div></section>

<section class="band"><h2>Logo</h2><div class="specs">
  ${specimen(C.night, horizontal(C.snow, C.silver, 64), "Main logo, on dark", "wide")}
  ${specimen(C.paper, horizontal(C.ink, C.steel, 64), "Main logo, on white", "wide")}
  ${specimen(C.night, arabic(C.snow, C.silver, 68), "Arabic logo. The symbol sits on the right and is never mirrored.", "wide")}
  ${specimen(C.paper, arabic(C.ink, C.steel, 68), "Arabic logo, on white", "wide")}
  ${specimen(C.night, stacked(C.snow, C.silver, 116), "Stacked, for square spaces")}
  ${specimen(C.paper, stacked(C.ink, C.ink, 116), "One colour, black")}
  ${specimen(C.night, stacked("#FFFFFF", "#FFFFFF", 116), "One colour, white")}
  ${specimen(L.surface, `<svg viewBox="-24 -24 ${(W.en.w * 0.68 + 118).toFixed(0)} 112" height="100" role="img" aria-label="Clear space of one corner width on every side">${`<rect x="-20" y="-20" width="${(W.en.w * 0.68 + 106).toFixed(0)}" height="104" fill="none" stroke="${C.blue}" stroke-width=".8" stroke-dasharray="3 3"/>`}${mark(C.ink, C.steel)}<path d="${W.en.d}" fill="${C.ink}" transform="translate(74 50) scale(.68)"/></svg>`, "Clear space: one corner width (24 units) on every side. Smallest logo: 20 px tall.", "wide")}
</div><p class="quiet">The Arabic name is spelled متريكو here. All Arabic on this page is waiting for Ahmed to read it.</p></section>

<section class="band"><h2>Keep it whole</h2><div class="wrongs">
  ${wrong(raw(`<g transform="rotate(20 32 32)">${mark(C.ink, C.steel)}</g>`), "Do not rotate it")}
  ${wrong(raw(mark(C.ink, L.accent)), "Do not make any part blue")}
  ${wrong(raw(mark(C.ink, L.good)), "Do not add any other colour")}
  ${wrong(raw(`<path d="${BLOCK}" fill="none" stroke="${C.ink}" stroke-width="2"/><path d="${CORNER}" fill="${C.steel}"/>`), "Do not outline it")}
  ${wrong(raw(`<g transform="translate(-10 14) scale(1.3 .7)">${mark(C.ink, C.steel)}</g>`), "Do not stretch it")}
  ${wrong(raw(`<path d="${BLOCK}" fill="${C.ink}"/><path d="${CORNER}" fill="${C.steel}" transform="translate(9 -9)"/>`, "-6 -16 86 86"), "Do not pull the corner away")}
</div></section>

<section class="band"><h2>App icon and profile pictures</h2><div class="icons">
  <figure>${icon(C.night, C.snow, C.silver, { size: 240 })}<figcaption>Shopify App Store and home screen</figcaption></figure>
  <figure>${icon(C.paper, C.ink, C.steel, { size: 160 })}<figcaption>Light version</figcaption></figure>
  <figure>${icon(C.night, C.snow, C.silver, { size: 128, radius: 0.5 })}<figcaption>Round profile picture</figcaption></figure>
  <figure class="tab">${icon(C.night, C.snow, C.silver, { size: 16 })}<span>Metrico</span><figcaption>Browser tab, 16 px</figcaption></figure>
</div></section>

<section class="band"><h2>Colour</h2><p class="lead">Mostly near-black or white. Blue only ever means yours, and it is never in the logo.</p><p>Your profit, the page you are on and the main button. Costs are greys, always with their name and number. Good, bad and warning come with a word or a sign as well.</p><div class="two">${swatches("dark")}${swatches("light")}</div></section>

<section class="band"><h2>Type and figures</h2><p>Alexandria for English and Arabic, one family under the SIL Open Font License. Switch on tabular figures wherever amounts are shown.</p><div class="scale">
  ${[["Display", 56, 600, "Know your share.", "اعرف نصيبك"], ["Title", 28, 600, "Where your sales go", "أين تذهب مبيعاتك"], ["Body", 17, 400, "14 orders have no courier invoice.", "14 طلبًا بلا فاتورة شحن."], ["Label", 13, 500, "Your share this month", "نصيبك هذا الشهر"]].map(([name, size, weight, en, ar]) => `<div><span>${name}<br>${size} px, ${weight}</span><p style="font-size:clamp(${Math.min(size, 30)}px,${size / 11}vw,${size}px);font-weight:${weight}">${en}</p><p lang="ar" dir="rtl" style="font-size:clamp(${Math.min(size, 30)}px,${size / 11}vw,${size}px);font-weight:${weight}">${ar}</p></div>`).join("")}
</div></section>

<section class="band"><h2>Blocks</h2><p>Three ways to show the same split. Use blocks to explain, the bar inside the app, and columns over time.</p><div class="blocks" style="${vars("dark")}"><div>${hundred("dark")}</div><div>${bar()}${legend()}<div class="gap">${columns()}<small>One block is EGP 100 of your share. Red blocks are a loss.</small></div></div></div>
  <h3>When a number is missing</h3><div class="unknown" style="${vars("dark")}"><div class="tile"><span>Delivery cost</span><strong>Unknown</strong><em>14 orders have no courier invoice</em></div><div class="tile mine"><span>Your share</span><strong>18,000</strong><em>Before the missing delivery cost</em></div><p>Solid means known. A broken edge means estimated or not known, always with the word too. Never draw a missing number as zero. The tile gets a broken edge and the word Unknown, and any total that leaves it out says so.</p></div></section>

<section class="band"><h2>Buttons, tiles and messages</h2><div class="two">${["dark", "light"].map((m) => `<div class="kit" style="${vars(m)}"><p class="row"><b class="btn">Install on Shopify</b><b class="btn second">View demo</b><b class="link">How this is worked out</b></p>${tiles(false)}<div class="note good"><b>Good</b>Linen shirts: your share rose from 9 to 14.</div><div class="note warn"><b>Warning</b>Delivery cost is Unknown for 14 orders.</div><div class="note bad"><b>Loss</b>Scarf ads cost EGP 300 more than they earned.</div></div>`).join("")}</div></section>

<section class="band"><h2>In the app</h2><div class="desks">${desktop("dark")}${desktop("light")}</div><div class="phones">${phone(false, "dark")}${phone(true, "dark")}${phone(true, "light")}</div></section>

<section class="band"><h2>Landing page top</h2><figure class="hero" style="${vars("dark")}"><nav>${horizontal(C.snow, C.silver, 30)}<span><a>Product</a><a>Demo</a><a>Pricing</a></span></nav><div><div><h3>Know your share.</h3><p>See what is left from every sale after products, ads, delivery and fees, and what would make it bigger.</p><p class="row"><b class="btn">Install on Shopify</b><b class="btn second">View demo</b></p></div><div class="hb">${hundred("dark")}${legend()}</div></div></figure></section>

<section class="band"><h2>Report email and share images</h2><div class="mailrow"><figure class="mail" style="${vars("light")}"><div class="subject"><b>Your month so far: EGP 18,000 is yours</b><span>Metrico, reports@metrico.example</span></div><div class="mtop">${horizontal(C.snow, C.silver, 30)}<span>1 to 14 November</span></div><div class="min"><p>Your share, EGP</p><strong>18,000</strong><p>Out of every EGP 100 you sold, EGP 18 is yours.</p>${bar()}${legend()}</div></figure>
  <div class="shares">${share(C.night, C.snow, C.silver)}${share(C.paper, C.ink, C.steel)}${share(C.night, C.snow, C.silver, "ar")}</div></div></section>

<section class="band"><h2>Tokens</h2><p>The app's own --mx- names, so screens change by swapping values. Cost 1 to 4 are new. The file is tokens.css.</p><div class="tokens"><table><thead><tr><th>Name</th><th>Dark</th><th>Light</th></tr></thead><tbody>${Object.keys(THEMES.dark).map((k) => `<tr><th>--mx-${k}</th>${["dark", "light"].map((m) => `<td><i style="background:${THEMES[m][k]}"></i>${THEMES[m][k]}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>

<section class="band"><h2>Spacing, shape and motion</h2><div class="two"><div><h3>Spacing and corners</h3><p>A 4 px base: 4, 8, 12, 16, 24, 32, 48. Small corners, like the blocks: 4 px for chips, 6 px for buttons and tiles, 12 px for cards and sheets. Text starts on the same edge as the block above it.</p></div><div><h3>Motion</h3><p>120, 200 and 320 ms with one ease-out curve. Motion only answers an action or shows a change: blocks fill from the bottom once, and your share may brighten once when it updates. Nothing loops. With reduced motion, everything appears in its final place.</p></div></div></section>

<section class="band"><h2>Chart colours</h2><p>The first colour is blue and is only for the merchant's own series. Others follow in order. With four or more series, every one is also named on the chart.</p><div class="two">${["dark", "light"].map((m) => `<div class="chips" style="${vars(m)}">${[1, 2, 3, 4, 5, 6].map((i) => `<div><i style="background:${THEMES[m][`chart-${i}`]}"></i><span>${i}${i === 1 ? ", yours" : ""}</span></div>`).join("")}</div>`).join("")}</div></section>

<section class="band"><h2>Voice</h2><p class="lead">Say the number, say what it means, say what to do.</p><div class="two"><div><h3>Say</h3><ul class="say"><li>Out of every EGP 100 you sold, EGP 18 is yours.</li><li>Delivery cost is Unknown for 14 orders.</li><li>Linen shirts leave you only EGP 9 of every 100. Check their delivery cost first.</li></ul></div><div><h3>Do not say</h3><ul class="say no"><li>Supercharge your profits with smart insights!</li><li>Delivery cost: 0.</li><li>You are doing great, keep it up.</li></ul></div></div></section>

<section class="band"><h2>Do and do not</h2><div class="two"><div><h3>Do</h3><ul class="say"><li>Keep blue for what is the merchant's: their share, their page, their action.</li><li>Draw known numbers solid and estimates with a broken edge, with the word.</li><li>Write Unknown when a number is missing.</li><li>Use near-black first. White is for light mode, email and print.</li></ul></div><div><h3>Do not</h3><ul class="say no"><li>Use blue as decoration, glow or background art.</li><li>Show a missing number as zero.</li><li>Add colour, gradients, 3D or arrows to the mark.</li><li>Invent customers, numbers or reviews.</li></ul></div></div></section>

<section class="band end"><h2>Before it goes live</h2><ul><li>A trademark search for the mark and the name. None has been done.</li><li>Ahmed reads the Arabic logo and lines. Until then they are marked as waiting.</li><li>Then, one at a time: the landing page, the app's colours and logo, the emails, and the Shopify listing icon.</li></ul></section>`;

const face = (file, range) => `@font-face{font-family:"BR";src:url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${file}.woff2`, here)).toString("base64")}) format("woff2");font-weight:100 900;font-display:swap${range ? `;unicode-range:${range}` : ""}}`;
const html = readFileSync(new URL("page.html", here), "utf8").replace("/*FONTS*/", () => face("alexandria") + face("alexandria-ar", "U+0600-06FF,U+200C-200F")).replace("<!--BODY-->", () => body.replace(/EGP (?=\d)/g, "EGP\u00a0"));
if (/[\u2013\u2014]/.test(html)) throw new Error("dash found");
writeFileSync(new URL("index.html", here), html);

/* logo files */
const out = new URL("assets/", here);
mkdirSync(out, { recursive: true });
const sized = (s, h) => { const [, , w0, h0] = s.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number); return s.replace(/ height="\d+"/, ` width="${Math.round((h * w0) / h0)}" height="${h}"`); };
const files = {
  "mark-on-dark": symbolSvg(C.snow, C.silver), "mark-on-light": symbolSvg(C.ink, C.steel), "mark-black": symbolSvg(C.ink, C.ink), "mark-white": symbolSvg("#FFFFFF", "#FFFFFF"),
  "lockup-on-dark": sized(horizontal(C.snow, C.silver), 64), "lockup-on-light": sized(horizontal(C.ink, C.steel), 64), "lockup-black": sized(horizontal(C.ink, C.ink), 64), "lockup-white": sized(horizontal("#FFFFFF", "#FFFFFF"), 64),
  "lockup-arabic-on-dark": sized(arabic(C.snow, C.silver), 68), "lockup-arabic-on-light": sized(arabic(C.ink, C.steel), 68), "lockup-stacked-on-dark": sized(stacked(C.snow, C.silver), 108), "lockup-stacked-on-light": sized(stacked(C.ink, C.steel), 108),
  "wordmark-on-dark": wordmark(C.snow), "wordmark-on-light": wordmark(C.ink),
  "favicon": icon(C.night, C.snow, C.silver, { size: 16 }), "app-icon": icon(C.night, C.snow, C.silver, { size: 180 }),
};
for (const [name, s] of Object.entries(files)) writeFileSync(new URL(`${name}.svg`, out), s + "\n");
const { chromium } = createRequire(import.meta.url)("playwright-core");
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ["--no-sandbox"] });
const page = await browser.newPage();
const png = async (name, s, w, h) => { await page.setViewportSize({ width: w, height: h }); await page.setContent(`<style>body{margin:0}svg{display:block;width:${w}px;height:${h}px}</style>${s}`); writeFileSync(new URL(`${name}.png`, out), await page.screenshot({ omitBackground: true })); };
// Square corners for the store and the home screen: they round the icon themselves.
await png("apple-touch-icon", icon(C.night, C.snow, C.silver, { size: 180, radius: 0 }), 180, 180);
for (const z of [1200, 512]) await png(`app-icon-${z}`, icon(C.night, C.snow, C.silver, { size: z, radius: 0 }), z, z);
for (const z of [32, 24, 16]) await png(`favicon-${z}`, icon(C.night, C.snow, C.silver, { size: z }), z, z);
await png("profile-800", icon(C.night, C.snow, C.silver, { size: 800, radius: 0 }), 800, 800);
await png("share-1200x630", share(C.night, C.snow, C.silver), 1200, 630);
await png("share-light-1200x630", share(C.paper, C.ink, C.steel), 1200, 630);
await png("share-arabic-1200x630", share(C.night, C.snow, C.silver, "ar"), 1200, 630);
await browser.close();
console.log("index.html", Math.round(html.length / 1024), "KB; lowest text contrast", Math.min(...Object.values(checked).map((v) => v.low[0])).toFixed(2));
