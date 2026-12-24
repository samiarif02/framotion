#!/bin/sh
# Puts the framotion program in ~/.framotion/bin. Changes nothing else on this computer.
# Another version: FRAMOTION_VERSION=v0.3.0. Another folder: FRAMOTION_HOME=/some/folder.
set -eu
repo="https://github.com/samiarif02/framotion"

fail() { printf 'Framotion was not installed: %s\n' "$*" >&2; exit 1; }

main() {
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
  if command -v sha256sum >/dev/null 2>&1; then got=$(sha256sum "$work/$file" | awk '{ print $1 }'); else got=$(shasum -a 256 "$work/$file" | awk '{ print $1 }'); fi
  [ -n "$want" ] && [ "$want" = "$got" ] || fail "the download does not match its checksum"
  tar -xzf "$work/$file" -C "$work" framotion
  "$work/framotion" version >/dev/null || fail "the program does not start on this computer"
  mkdir -p "$home/bin"
  mv -f "$work/framotion" "$home/bin/framotion"
  printf '%s is in %s\n' "$("$home/bin/framotion" version)" "$home/bin/framotion"
  command -v ffmpeg >/dev/null 2>&1 || printf 'It needs ffmpeg, which is missing: https://ffmpeg.org/download.html\n'
  printf 'Try it: %s check video.mp4\n' "$home/bin/framotion"
}

main
