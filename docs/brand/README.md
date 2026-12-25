# Metrico brand kit: Your share

"Know your share." One square of sales with one corner set apart: the corner is the merchant's.

- `index.html`: the whole guide on one page (mark, logos, colour, type, spacing, charts, motion, voice, do and do not, screens).
- `tokens.css`: dark (main) and light values under the app's `--mx-*` names.
- `assets/`: SVG mark, wordmark and lockups; favicon; apple-touch icon; 1200 px Shopify app icon; profile picture; share images.
- Rebuild with `node docs/brand/build.mjs`. It needs Chromium for the PNG files (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`).
- `node docs/brand/check.mjs` fails if any text pair is under 4.5:1.

## Rules that matter most

- Blue (`accent`, `nav-active`, `focus`, `chart-1`) means "yours": what the merchant keeps, or their own action. Never decoration.
- Solid means known. A broken edge means estimated or not known, and the word is always there too. Never show a missing number as zero.
- The logo is black, white and silver (`#a9afba` on dark, `#8a919d` on light). No blue in it.
- The mark is never redrawn: no arrow, no pulling the corner away, no other colour for it.

## For whoever applies it to the app

- Swap values in `src/shared/design-system/tokens.css`. `--mx-info*` and `--mx-assumed*` become neutral on purpose: blue no longer means information.
- Check every use of `--mx-accent` and `--mx-chart-1`. Where it is decoration or another party's series, use a neutral or another chart colour.
- Self-host Alexandria (`fonts/`) as `--font-brand`, and switch on tabular figures wherever amounts are shown.

## Still open

Ahmed to read all Arabic text (including the spelling متريكو). No trademark search has been done.
Font: Alexandria, SIL Open Font License 1.1.
