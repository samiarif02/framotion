#!/bin/sh
# Puts the framotion program in ~/.framotion/bin. Changes nothing else on this computer.
# With --films it also puts the ten films by Framotion there: ... | sh -s -- --films
# With --postyframes it brings the PostyFrames renderer.
# Another version: FRAMOTION_VERSION=v0.3.0. Another folder: FRAMOTION_HOME=/some/folder.
set -eu
repo="https://github.com/samiarif02/framotion"

fail() { printf 'Framotion was not installed: %s\n' "$*" >&2; exit 1; }

sum() { if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1"; else shasum -a 256 "$1"; fi | awk '{ print $1 }'; }

# A large file: say so, and show how far it is when somebody is looking.
large() { printf 'Getting %s\n' "$3"; if [ -t 2 ]; then curl -fL --progress-bar -o "$1" "$2"; else curl -fsSL -o "$1" "$2"; fi; }

# The version our examples are tested with.
postyframes() {
  v="0.9.30" repo_pf="https://github.com/xhusnain/postyframes"
  [ "$name" != linux-arm64 ] || fail "Framotion itself is ready, but there is no PostyFrames program for Linux on arm64"
  pf="postyframes-v$v-$name.tar.gz"
  large "$work/$pf" "$repo_pf/releases/download/v$v/$pf" "PostyFrames" || fail "could not download $pf. Framotion itself is ready"
  curl -fsSL -o "$work/pf-sum" "$repo_pf/releases/download/v$v/$pf.sha256" || fail "could not download the checksum of PostyFrames. Framotion itself is ready"
  [ "$(awk '{ print $1; exit }' "$work/pf-sum")" = "$(sum "$work/$pf")" ] || fail "the PostyFrames download does not match its checksum. Framotion itself is ready"
  mkdir "$work/pf"
  tar -xzf "$work/$pf" -C "$work/pf"
  mv -f "$work/pf/postyframes" "$home/bin/postyframes"
  printf 'PostyFrames %s is in %s\n' "$v" "$home/bin/postyframes"
}

get_films() {
  t="framotion-templates.tar.gz"
  large "$work/$t" "$from/$t" "our films, about 55 MB" || fail "could not download the films. Framotion itself is ready"
  [ "$(awk -v f="$t" '$2 == f { print $1 }' "$work/sums")" = "$(sum "$work/$t")" ] || fail "the films do not match their checksum. Framotion itself is ready"
  tar -xzf "$work/$t" -C "$work"
  rm -rf "$home/templates"
  mv "$work/templates" "$home/templates"
  printf 'Our films are in %s\nNext: %s setup --approver <your name>, then %s films\n' "$home/templates" "$home/bin/framotion" "$home/bin/framotion"
}

main() {
  extra="" films=""
  for a in "$@"; do case "$a" in --postyframes) extra=yes ;; --films) films=yes ;; *) fail "'$a' is not an option here. There are: --films, --postyframes" ;; esac; done
  system=$(uname -s) processor=$(uname -m)
  if [ "$system $processor" = "Darwin x86_64" ] && [ "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" = 1 ]; then processor=arm64; fi
  case "$system $processor" in
    "Darwin arm64") name=macos-apple ;;
    "Darwin x86_64") name=macos-intel ;;
    "Linux x86_64") name=linux-x64 ;;
    "Linux aarch64" | "Linux arm64") name=linux-arm64 ;;
    *) fail "there is no ready program for $system on $processor. With Rust you can build it: cargo install --git $repo" ;;
  esac
  file="framotion-$name.tar.gz"
  if [ -n "${FRAMOTION_VERSION:-}" ]; then from="$repo/releases/download/$FRAMOTION_VERSION"; else from="$repo/releases/latest/download"; fi
  home="${FRAMOTION_HOME:-$HOME/.framotion}"
  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  curl -fsSL -o "$work/$file" "$from/$file" || fail "could not download $from/$file"
  curl -fsSL -o "$work/sums" "$from/SHA256SUMS" || fail "could not download the checksums"
  want=$(awk -v f="$file" '$2 == f { print $1 }' "$work/sums")
  got=$(sum "$work/$file")
  [ -n "$want" ] && [ "$want" = "$got" ] || fail "the download does not match its checksum"
  tar -xzf "$work/$file" -C "$work" framotion
  "$work/framotion" version >/dev/null || fail "the program does not start on this computer"
  mkdir -p "$home/bin"
  mv -f "$work/framotion" "$home/bin/framotion"
  printf '%s is in %s\n' "$("$home/bin/framotion" version)" "$home/bin/framotion"
  command -v ffmpeg >/dev/null 2>&1 || printf 'It needs ffmpeg, which is missing: https://ffmpeg.org/download.html\n'
  printf 'Try it: %s check video.mp4\n' "$home/bin/framotion"
  if [ -n "$extra" ]; then postyframes; fi
  if [ -n "$films" ]; then get_films; fi
  # Nobody's settings are changed here, so say how to do it.
  if ! command -v framotion >/dev/null 2>&1; then
    case "${SHELL:-}" in */zsh) rc=.zshrc ;; */bash) if [ "$system" = Darwin ]; then rc=.bash_profile; else rc=.bashrc; fi ;; *) rc=.profile ;; esac
    printf 'To write only `framotion`, run this once and open a new terminal:\n  echo '"'"'export PATH="%s:$PATH"'"'"' >> ~/%s\n' "$home/bin" "$rc"
  fi
}

main "$@"
