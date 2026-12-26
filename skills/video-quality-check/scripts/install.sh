#!/bin/sh
# Puts one program, framotion 0.11.0, in ~/.framotion/bin. Changes nothing else on this computer and needs no administrator rights.
# The version and the checksums are fixed here: a file that differs is not installed.
# Source of the program: https://github.com/samiarif02/framotion/tree/v0.11.0
set -eu
version="v0.11.0"

fail() { printf 'Framotion was not installed: %s\n' "$*" >&2; exit 1; }

case "$(uname -s) $(uname -m)" in
  "Darwin arm64") name=macos-apple want=2e5033d31173bd7426b6ac3a1e4646e98bac6759e4ac2e2cf6d57d0df174a62d ;;
  "Darwin x86_64") name=macos-intel want=522377d2408903e83b555e597a4cebe869faf8983974a72905153802f57d8015 ;;
  "Linux x86_64") name=linux-x64 want=c0d6a7ebb76e458af170c16d1650a4fbdcf48d5c3951a0f2276f1ddafe0ea0d1 ;;
  "Linux aarch64" | "Linux arm64") name=linux-arm64 want=f174b2e6ab489e615c5dbfb24b52b8704231a2bf1ae5dab4424721c9670816eb ;;
  *) fail "there is no program for $(uname -s) on $(uname -m)" ;;
esac

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
curl -fsSL -o "$work/framotion.tar.gz" "https://github.com/samiarif02/framotion/releases/download/$version/framotion-$name.tar.gz" || fail "the download did not work"
if command -v sha256sum >/dev/null 2>&1; then got=$(sha256sum "$work/framotion.tar.gz"); else got=$(shasum -a 256 "$work/framotion.tar.gz"); fi
[ "${got%% *}" = "$want" ] || fail "the download does not match its checksum"

tar -xzf "$work/framotion.tar.gz" -C "$work" framotion
mkdir -p "$HOME/.framotion/bin"
mv -f "$work/framotion" "$HOME/.framotion/bin/framotion"
printf '%s is in %s\n' "$("$HOME/.framotion/bin/framotion" version)" "$HOME/.framotion/bin/framotion"
command -v ffmpeg >/dev/null 2>&1 || printf 'It needs ffmpeg, which is missing: https://ffmpeg.org/download.html\n'
