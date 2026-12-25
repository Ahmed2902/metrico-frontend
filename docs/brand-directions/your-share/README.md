# Metrico brand guide: Your share (proposal)

The direction Ahmed chose, developed. Nothing here is used by the app or the site yet.

- `index.html` is the guide: one self-contained page.
- `assets/` holds the logos (SVG), app icon, favicon, profile picture and share images (PNG).
- Rebuild both with `node docs/brand-directions/your-share/guide.mjs` (needs a Chromium for the PNG files; set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` if Playwright cannot find one).
- `brand.mjs` builds the logos from the mark in `../marks.mjs`. `outline.py` turns the fixed words into outlines.
- Colours are `TOKENS.c` in `../tokens.mjs`, plus the four cost greys in `guide.mjs`.

Open before use: trademark search, a native Arabic reader, and confirmation of the Arabic spelling متريكو.
Font: Alexandria, SIL Open Font License 1.1.
