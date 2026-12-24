#!/bin/sh
# Starts the program that fits this computer. Apps on a Mac often don't know where Homebrew put ffmpeg, so say it.
here=$(cd "$(dirname "$0")" && pwd)
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/opt/local/bin"
export PATH
case "$(uname -s) $(uname -m)" in
  "Darwin arm64") name=macos-apple ;;
  "Darwin x86_64") name=macos-intel ;;
  "Linux x86_64") name=linux-x64 ;;
  "Linux aarch64" | "Linux arm64") name=linux-arm64 ;;
  *) echo "Framotion has no program for $(uname -s) on $(uname -m)" >&2; exit 1 ;;
esac
[ -x "$here/framotion-$name" ] || chmod +x "$here/framotion-$name"
exec "$here/framotion-$name" mcp
