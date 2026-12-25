# Subsets the open-licence fonts and turns the name "metrico" into outlines for the wordmarks.
# python3 docs/brand-directions/prepare.py <folder with the unpacked @fontsource packages>
import sys, json, glob, subprocess, pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
src = pathlib.Path(sys.argv[1]); here = pathlib.Path(__file__).parent
def find(name): return glob.glob(str(src / '*' / 'package' / 'files' / name))[0]
LATIN = 'U+0020-007E,U+00A0,U+00B7,U+00D7,U+2019,U+201C,U+201D,U+2212'
FONTS = {'host': ('host-grotesk-latin-wght-normal.woff2', LATIN), 'hanken': ('hanken-grotesk-latin-wght-normal.woff2', LATIN), 'alexandria': ('alexandria-latin-wght-normal.woff2', LATIN),
         'vazirmatn-ar': ('vazirmatn-arabic-wght-normal.woff2', 'U+0600-06FF,U+200C-200F'), 'plex-ar-400': ('ibm-plex-sans-arabic-arabic-400-normal.woff2', 'U+0600-06FF'), 'plex-ar-600': ('ibm-plex-sans-arabic-arabic-600-normal.woff2', 'U+0600-06FF'), 'alexandria-ar': ('alexandria-arabic-wght-normal.woff2', 'U+0600-06FF')}
for k, (f, u) in FONTS.items():
    subprocess.run(['pyftsubset', find(f), f'--unicodes={u}', '--flavor=woff2', '--layout-features=*', f'--output-file={here}/fonts/{k}.woff2'], check=True)
# The symbol stands beside the name, so all seven letters come from the font, at one x-height.
WORDS = {'a': ('host-grotesk-latin-wght-normal.woff2', 560, 35, -0.025), 'b': ('hanken-grotesk-latin-wght-normal.woff2', 620, 35, -0.025), 'c': ('alexandria-latin-wght-normal.woff2', 520, 34, -0.035)}
out = {}
for k, (f, wght, m_height, track) in WORDS.items():
    font = instantiateVariableFont(TTFont(find(f)), {'wght': wght})
    gs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font['head'].unitsPerEm
    scale = m_height / font['OS/2'].sxHeight; x = 0; paths = []
    for ch in 'metrico':
        pen = SVGPathPen(gs, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')); gs[cmap[ord(ch)]].draw(TransformPen(pen, (scale, 0, 0, -scale, x, 0))); paths.append(pen.getCommands()); x += (gs[cmap[ord(ch)]].width + track * upm) * scale
    out[k] = {'d': ''.join(paths), 'width': round(x, 2)}
(here / 'letters.json').write_text(json.dumps(out))
