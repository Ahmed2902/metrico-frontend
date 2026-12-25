# Subsets the open-licence fonts and turns the letters "etrico" into outlines for the wordmarks.
# python3 docs/brand-directions/prepare.py <folder with the unpacked @fontsource packages>
import sys, json, glob, subprocess, pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
src = pathlib.Path(sys.argv[1]); here = pathlib.Path(__file__).parent
def find(name): return glob.glob(str(src / '*' / 'package' / 'files' / name))[0]
LATIN = 'U+0020-007E,U+00A0,U+00B7,U+00D7,U+2019,U+201C,U+201D,U+2212'
FONTS = {'geist': ('geist-latin-wght-normal.woff2', LATIN), 'plex': ('ibm-plex-sans-latin-wght-normal.woff2', LATIN), 'alexandria': ('alexandria-latin-wght-normal.woff2', LATIN),
         'geist-ar': ('vazirmatn-arabic-wght-normal.woff2', 'U+0600-06FF,U+200C-200F'), 'plex-ar-400': ('ibm-plex-sans-arabic-arabic-400-normal.woff2', 'U+0600-06FF'), 'plex-ar-600': ('ibm-plex-sans-arabic-arabic-600-normal.woff2', 'U+0600-06FF'), 'alexandria-ar': ('alexandria-arabic-wght-normal.woff2', 'U+0600-06FF')}
for k, (f, u) in FONTS.items():
    subprocess.run(['pyftsubset', find(f), f'--unicodes={u}', '--flavor=woff2', '--layout-features=*', f'--output-file={here}/fonts/{k}.woff2'], check=True)
# The m is the hand-drawn symbol; the other six letters start from the font and sit on the same x-height as the m.
WORDS = {'a': ('geist-latin-wght-normal.woff2', 620, 44, -0.02), 'b': ('ibm-plex-sans-latin-wght-normal.woff2', 620, 30, -0.005), 'c': ('alexandria-latin-wght-normal.woff2', 600, 44, -0.03)}
out = {}
for k, (f, wght, m_height, track) in WORDS.items():
    font = instantiateVariableFont(TTFont(find(f)), {'wght': wght})
    gs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font['head'].unitsPerEm
    scale = m_height / font['OS/2'].sxHeight; x = 0; paths = []
    for ch in 'etrico':
        pen = SVGPathPen(gs, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')); gs[cmap[ord(ch)]].draw(TransformPen(pen, (scale, 0, 0, -scale, x, 0))); paths.append(pen.getCommands()); x += (gs[cmap[ord(ch)]].width + track * upm) * scale
    out[k] = {'d': ''.join(paths), 'width': round(x, 2)}
(here / 'letters.json').write_text(json.dumps(out))
