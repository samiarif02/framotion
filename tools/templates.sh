#!/bin/sh
# Packs our films for a release: sh tools/templates.sh out/framotion-templates.tar.gz
set -eu
here=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/templates/remotion-project"
# Without what npm installs, and never with somebody's own video.
(cd "$here/examples/remotion/project" && tar -cf - --exclude node_modules --exclude .DS_Store --exclude ./showreel --exclude '*.film.tsx' --exclude ./public/talks --exclude ./src/talks --exclude __pycache__ .) | tar -xf - -C "$work/templates/remotion-project"
mkdir "$work/templates/open"
cp -R "$here/examples/open/film.html" "$here/examples/open/open.m4a" "$here/examples/open/fonts" "$work/templates/open/"
cp "$here/LICENSE" "$work/templates/LICENSE"
cat > "$work/templates/NOTICE" <<END
Films by Framotion, https://github.com/samiarif02/framotion, Apache-2.0 (LICENSE). Their sound is made by examples/remotion/sounds.py.
The typefaces in them are under the SIL Open Font License. The places, the chess set, the plant and the can in Kevin, and the camera in Still are CC0, from Poly Haven, see remotion-project/public/places/SOURCES.md. remotion-project runs on Remotion, which has its own licence: https://www.remotion.dev/license. open runs on PostyFrames, which is Apache-2.0.
END
tar -C "$work" -czf "$1" templates
