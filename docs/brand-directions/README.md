# Metrico brand directions (proposal)

Three directions to choose from. Nothing here is used by the app or the site.

- `index.html` is the page: one self-contained file. Rebuild it with `node docs/brand-directions/build.mjs`.
- `svg/` holds each symbol (one colour, two colours, and the 16 px drawing), wordmark and app icon.
- `marks.mjs` is where the marks are drawn, `tokens.mjs` holds the colours, `page.html` the page's styles.
- `node docs/brand-directions/check.mjs` prints text contrast and how far apart the chart colours stay for colour-blind readers.
- `prepare.py` subsets the fonts and turns the wordmark letters into outlines. In each wordmark the m is drawn by hand; the other six letters start from the direction's font.

Fonts, all under the SIL Open Font License 1.1: Geist (Geist Project Authors), Vazirmatn (Vazirmatn Project Authors), IBM Plex Sans and IBM Plex Sans Arabic (IBM Corp.), Alexandria (Alexandria Project Authors).

The look-alike notes come from memory. They are not a trademark search.
