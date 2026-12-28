#!/bin/sh
# Builds the npm package from a published release, whose checksums it compares: sh tools/npm.sh v0.12.0 out
set -eu
tag=$1 out=$2 here=$(cd "$(dirname "$0")/.." && pwd) work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
from="https://github.com/samiarif02/framotion/releases/download/$tag"
[ "v$(node -p "require('$here/npm/package.json').version")" = "$tag" ] || { echo "npm/package.json has another version than $tag" >&2; exit 1; }
rm -rf "$out"
mkdir -p "$out/programs"
cp -R "$here/npm/." "$out/"
cp "$here/LICENSE" "$out/"
curl -fsSL -o "$work/SHA256SUMS" "$from/SHA256SUMS"
sum() { awk -v f="$1" '$2 == f { print $1 }' "$work/SHA256SUMS"; }
have() { if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1"; else shasum -a 256 "$1"; fi | awk '{ print $1 }'; }
for name in macos-apple macos-intel linux-x64 linux-arm64 windows-x64; do
  end=tar.gz exe=""
  if [ "$name" = windows-x64 ]; then end=zip exe=.exe; fi
  file="framotion-$name.$end"
  curl -fsSL -o "$work/$file" "$from/$file"
  [ -n "$(sum "$file")" ] && [ "$(have "$work/$file")" = "$(sum "$file")" ] || { echo "$file does not match its checksum" >&2; exit 1; }
  mkdir "$work/$name"
  if [ "$end" = zip ]; then unzip -q "$work/$file" -d "$work/$name"; else tar -xzf "$work/$file" -C "$work/$name"; fi
  cp "$work/$name/framotion$exe" "$out/programs/framotion-$name$exe"
  chmod 755 "$out/programs/framotion-$name$exe"
done
films="framotion-templates.tar.gz"
size=$(curl -fsSLI "$from/$films" | tr -d '\r' | awk 'tolower($1) == "content-length:" { n = $2 } END { print n }')
printf '{ "version": "%s", "films": { "url": "%s", "sha256": "%s", "size": %s } }\n' "${tag#v}" "$from/$films" "$(sum "$films")" "$size" > "$out/programs/about.json"
cat "$out/programs/about.json"
