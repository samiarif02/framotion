#!/usr/bin/env python3
"""Writes the film wall in site/index.html from templates/index.json. The small films lie in site/films."""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
films = {t["name"]: t for t in json.loads((root / "templates/index.json").read_text())}
title = {"app-launch": "App launch", "product-demo": "Web app demo", "product-demo-3d": "3D product, taken apart", "logo-sting": "3D logo", "kinetic-type": "Kinetic type",
         "price-of-the-day": "Price of the day", "event-invite": "Event invitation", "data-chart": "Data chart", "map-route": "Map route", "film-title": "3D title",
         "remotion-launch": "Launch film, Remotion", "remotion-keyboard": "3D product, Remotion", "remotion-reel": "Tips reel, Remotion"}
# Films in a row share one height, so shapes are mixed on purpose. The number is the place on a phone, two columns wide.
rows = [[("product-demo-3d", 1), ("app-launch", 2), ("film-title", 5)], [("remotion-launch", 4), ("remotion-reel", 3), ("remotion-keyboard", 7)], [("kinetic-type", 6), ("logo-sting", 8), ("event-invite", 6), ("product-turntable", 11)],
        [("data-chart", 10), ("travel-product", 9), ("map-route", 12)], [("release-notes", 14), ("number-of-the-week", 11), ("product-demo", 0)],
        [("planet-reveal", 17), ("price-of-the-day", 13), ("article-highlight", 18)], [("customer-quote", 13), ("night-event", 19), ("outdoor-opening", 15)]]
assert sorted(n for r in rows for n, _ in r) == sorted(films)
out = []
for row in rows:
    out.append('  <div class="row">')
    for name, place in row:
        t = films[name]
        w = 768 if t["width"] > t["height"] else 540 if t["width"] == t["height"] else 432
        h = round(w * t["height"] / t["width"])
        shape = "wide" if w == 768 else "square" if w == 540 else "tall"
        label = title.get(name, name.replace("-", " ").capitalize())
        out.append(f'    <figure class="{shape}" style="--r:{t["width"] / t["height"]:.4f};--m:{place}"><video src="films/{name}.mp4" poster="films/{name}.jpg" width="{w}" height="{h}" muted loop playsinline preload="none" aria-label="{t["about"]}"></video>'
                   f'<figcaption>{label}<code>{name}</code></figcaption></figure>')
    out.append("  </div>")
page = root / "site/index.html"
text = page.read_text()
start, end = "<!-- films -->\n", "  <!-- /films -->"
a, b = text.index(start) + len(start), text.index(end)
page.write_text(text[:a] + "\n".join(out) + "\n" + text[b:])
