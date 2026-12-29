#!/usr/bin/env python3
"""An image -> a black and white cut-out for the print look of a talk. Needs a Mac (macOS 14). Elsewhere put a PNG with a transparent background there yourself.

  python3 picture.py thinker.jpg my-talk thinker            -> { as: "picture", show: "thinker" }
  python3 picture.py stones.jpg my-talk stone --at 0.8,0.4   only the thing at this place (from the top left, 0 to 1)

Only use images that you may use: your own, or free ones (CC0, public domain). Good places: museums with open access, NASA."""
import argparse, pathlib, platform, re, shutil, subprocess as sp, sys
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("image"); p.add_argument("talk"); p.add_argument("name"); p.add_argument("--at", metavar="X,Y")
o = p.parse_args(); here = pathlib.Path(__file__).resolve().parent; out = here.parent / "public" / "talks" / o.talk
if not out.is_dir(): sys.exit(f"picture: there is no talk called {o.talk}. Run prepare.py first")
if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", o.name): sys.exit("picture: the name takes small letters, numbers and -")
if not pathlib.Path(o.image).is_file(): sys.exit(f"picture: {o.image}: there is no such file")
if platform.system() != "Darwin" or not shutil.which("swiftc"): sys.exit(f"picture: this needs a Mac with Apple's command line tools. Put a PNG with a transparent background at {out / (o.name + '.png')} yourself")
tool = pathlib.Path.home() / ".framotion" / "picture"; tool.parent.mkdir(exist_ok=True)
if not tool.exists() or tool.stat().st_mtime < (here / "picture.swift").stat().st_mtime:
    r = sp.run(["swiftc", "-O", str(here / "picture.swift"), "-o", str(tool)], capture_output=True, text=True)
    if r.returncode: sys.exit("picture: " + r.stderr[-500:])
r = sp.run([str(tool), o.image, str(out / f"{o.name}.png")] + ([o.at] if o.at else []), capture_output=True, text=True)
if r.returncode: sys.exit("picture: " + (r.stderr.strip()[-300:] or "it did not work"))
print(f"{r.stdout.strip()}: {out / (o.name + '.png')}")
