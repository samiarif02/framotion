#!/bin/sh
# Packs the PostyFrames templates named in templates/index.json: sh tools/templates.sh out/framotion-templates.tar.gz
set -eu
commit=e916c07ca7acfb5fb68eaf3f4c426c58d2673997 # PostyFrames v0.9.30
here=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git init -q "$work/pf"
git -C "$work/pf" fetch -q --depth 1 https://github.com/xhusnain/postyframes "$commit"
git -C "$work/pf" checkout -q FETCH_HEAD
mkdir "$work/templates"
sed -n 's/^  {"name": "\([a-z0-9-]*\)".*/\1/p' "$here/templates/index.json" | grep -v "^remotion-" | while read -r name; do
  cp -R "$work/pf/templates/$name" "$work/templates/$name"
done
# Our only change: it ends 0.4 s sooner, because it stood still for longer than the checks allow.
sed 's/<scene id="demo" duration="13.8s">/<scene id="demo" duration="13.4s">/' "$work/pf/templates/product-demo/film.html" > "$work/templates/product-demo/film.html"
grep -q 'duration="13.4s"' "$work/templates/product-demo/film.html"
# Our own Remotion films, without what npm installs.
mkdir "$work/templates/remotion-project"
(cd "$here/examples/remotion/project" && tar -cf - --exclude node_modules --exclude .DS_Store --exclude ./showreel .) | tar -xf - -C "$work/templates/remotion-project"
cp "$work/pf/LICENSE" "$work/templates/LICENSE"
cat > "$work/templates/NOTICE" <<END
remotion-project is by Framotion, https://github.com/samiarif02/framotion, Apache-2.0. The typeface Archivo in it is under the SIL Open Font License.
All other templates are from PostyFrames, https://github.com/xhusnain/postyframes, commit $commit, Apache-2.0 (LICENSE).
Changed by Framotion: product-demo/film.html ends 0.4 s sooner. The music in them is CC0; each source stands beside the file.
END
tar -C "$work" -czf "$1" templates
