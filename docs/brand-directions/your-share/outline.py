# Turns the fixed brand words into outlines, with HarfBuzz shaping for Arabic.
# python3 docs/brand-directions/your-share/outline.py <folder with the unpacked @fontsource packages>
import sys, io, json, glob, pathlib
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
src = pathlib.Path(sys.argv[1]); here = pathlib.Path(__file__).parent
def load(script, wght):
    f = TTFont(glob.glob(str(src / '*' / 'package' / 'files' / f'alexandria-{script}-wght-normal.woff2'))[0])
    f = instantiateVariableFont(f, {'wght': wght}); f.flavor = None
    b = io.BytesIO(); f.save(b); return TTFont(io.BytesIO(b.getvalue())), b.getvalue()
def word(text, script, wght, track=0.0):
    font, data = load(script, wght)
    hbf = hb.Font(hb.Face(data)); buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(hbf, buf)
    upm = font['head'].unitsPerEm; k = 100 / upm; x = 0; d = []; gs = font.getGlyphSet(); order = font.getGlyphOrder()
    for i, p in zip(buf.glyph_infos, buf.glyph_positions):
        assert i.codepoint != 0, ('missing glyph', text)
        pen = SVGPathPen(gs, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
        gs[order[i.codepoint]].draw(TransformPen(pen, (k, 0, 0, -k, x + p.x_offset * k, -p.y_offset * k))); d.append(pen.getCommands())
        x += (p.x_advance + track * upm) * k
    return {'d': ''.join(d), 'w': round(x, 1)}
# Arabic faces carry no Latin, so the full stop and spaces come from the Arabic subset only where present.
out = {'en': word('metrico', 'latin', 520, -0.035), 'ar': word('متريكو', 'arabic', 600),
       'tag': word('Know your share.', 'latin', 600, -0.03), 'tagAr': word('اعرف نصيبك', 'arabic', 600)}
(here / 'words.json').write_text(json.dumps(out, ensure_ascii=False))
