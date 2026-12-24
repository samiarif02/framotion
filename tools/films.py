#!/usr/bin/env python3
"""Writes the film wall in site/index.html from templates/index.json. The small films lie in site/films."""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
films = {t["name"]: t for t in json.loads((root / "templates/index.json").read_text())}
# Only films we made ourselves are shown here.
title = {"remotion-launch": "Launch film", "remotion-keyboard": "3D product", "remotion-reel": "Tips reel", "remotion-dominoes": "Web app demo", "remotion-balloon": "3D logo", "remotion-phone": "Phone app"}
# Films in a row share one height, so shapes are mixed on purpose. The number is the place on a phone, two columns wide.
rows = [[("remotion-dominoes", 0), ("remotion-phone", 1), ("remotion-balloon", 3)], [("remotion-launch", 4), ("remotion-reel", 2), ("remotion-keyboard", 5)]]
out = []
for row in rows:
    out.append('  <div class="row">')
    for name, place in row:
        t = films[name]
        w = 768 if t["width"] > t["height"] else 540 if t["width"] == t["height"] else 432
        h = round(w * t["height"] / t["width"])
        shape = "wide" if w == 768 else "square" if w == 540 else "tall"
        label = title[name]
        out.append(f'    <figure class="{shape}" style="--r:{t["width"] / t["height"]:.4f};--m:{place}"><button data-film="{name}" aria-label="Play {label} with sound"><video src="films/{name}.mp4" poster="films/{name}.jpg" width="{w}" height="{h}" muted loop playsinline preload="none" aria-label="{t["about"]}"></video></button>'
                   f'<figcaption>{label}<code>{name}</code></figcaption></figure>')
    out.append("  </div>")
page = root / "site/index.html"
text = page.read_text()
start, end = "<!-- films -->\n", "  <!-- /films -->"
a, b = text.index(start) + len(start), text.index(end)
page.write_text(text[:a] + "\n".join(out) + "\n" + text[b:])
