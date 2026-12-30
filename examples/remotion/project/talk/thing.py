#!/usr/bin/env python3
"""Real 3D things for a talk, from Poly Haven: more than 500 models, all CC0 (free for everything, no name needed).

  python3 thing.py find trap mouse             what is there for these words
  python3 thing.py get mousetrap my-talk       -> { as: "object", show: "mousetrap" }

This asks polyhaven.com. Nothing about you or the talk is sent there."""
import json, pathlib, sys, urllib.request as u
def fail(t): sys.exit("thing: " + t)
def get(url):
    try: return u.urlopen(u.Request(url, headers={"User-Agent": "framotion"}), timeout=60).read()
    except Exception as e: fail(f"polyhaven.com did not answer ({e}). Try again later")
a = sys.argv[1:]
if len(a) < 2 or a[0] not in ("find", "get"): sys.exit(__doc__)
if a[0] == "find":
    all_ = json.loads(get("https://api.polyhaven.com/assets?t=models")); hits = []
    for k, m in all_.items():
        text = " ".join([k.replace("_", " "), m.get("name", ""), *m.get("tags", []), *m.get("categories", [])]).lower(); n = sum(3 if w.lower() in k.lower() else 1 for w in a[1:] if w.lower() in text)
        if n: hits.append((-n, k, ", ".join(m.get("tags", [])[:7])))
    for _, k, t in sorted(hits)[:20]: print(f"{k:32} {t}")
    if not hits: print("nothing. Try a simpler or a wider word: what does it look like, what is it used for?")
else:
    if len(a) != 3: sys.exit(__doc__)
    folder = pathlib.Path(__file__).resolve().parent.parent / "public" / "talks" / a[2]
    if not folder.is_dir(): fail(f"there is no talk called {a[2]}. Run prepare.py first")
    if not all(c.isalnum() or c in "_-" for c in a[1]): fail("this is not the name of a model")
    files = json.loads(get(f"https://api.polyhaven.com/files/{a[1]}"))
    if "gltf" not in files: fail(f"{a[1]} is not a model there. Look with: thing.py find <words>")
    g = files["gltf"]["1k"]["gltf"]; out = folder / a[1]; size = 0
    for name, url in [(f"{a[1]}.gltf", g["url"])] + [(k, v["url"]) for k, v in g["include"].items()]:
        p = (out / name).resolve()
        if out.resolve() not in p.parents: fail("a file of this model has a strange name")
        p.parent.mkdir(parents=True, exist_ok=True); d = get(url); p.write_bytes(d); size += len(d)
    print(f'{size / 1e6:.1f} MB: {out}\n{{ as: "object", show: "{a[1]}" }}')
