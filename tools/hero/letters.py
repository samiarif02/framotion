#!/usr/bin/env python3
"""Takes the outlines of FRAMOTION out of our typeface: needs fonttools, brotli and skia-pathops.
Writes tools/hero/letters.json. Only needed again when the name or the typeface changes."""
import json, pathlib
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps
from fontTools.varLib.instancer import instantiateVariableFont

root = pathlib.Path(__file__).resolve().parents[2]
names = TTFont(root / "site/fonts/archivo.woff2").getBestCmap()
used = {names[ord(c)] for c in "FRAMOTION"}


def outlines(width):
    font = instantiateVariableFont(TTFont(root / "site/fonts/archivo.woff2"), {"wght": 900, "wdth": width})
    removeOverlaps(font, used)
    glyphs, unit, out = font.getGlyphSet(), font["head"].unitsPerEm, {}
    for c in sorted(set("FRAMOTION")):
        pen = DecomposingRecordingPen(glyphs)
        glyphs[names[ord(c)]].draw(pen)
        n = lambda p: [round(p[0] / unit, 4), round(p[1] / unit, 4)]
        path = []
        for op, a in pen.value:
            if op == "qCurveTo":
                # Points between two control points are left out in the font.
                for i, q in enumerate(a[:-1]):
                    end = a[-1] if i == len(a) - 2 else ((q[0] + a[i + 1][0]) / 2, (q[1] + a[i + 1][1]) / 2)
                    path.append(["Q", *n(q), *n(end)])
            elif op == "curveTo":
                path.append(["C", *n(a[0]), *n(a[1]), *n(a[2])])
            elif op in ("moveTo", "lineTo"):
                path.append(["M" if op == "moveTo" else "L", *n(a[0])])
        out[c] = path
    return out


# Tall and narrow for one line, wide for three lines on a phone.
out = {"tall": outlines(64), "wide": outlines(112)}
(root / "tools/hero/letters.json").write_text(json.dumps(out, separators=(",", ":")))
print({k: len(v) for k, v in out.items()})
