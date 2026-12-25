#!/bin/sh
# Builds site/gallery.js. Needs the packages of examples/remotion/project.
cd "$(dirname "$0")/../../examples/remotion/project" && NODE_PATH="$PWD/node_modules" node_modules/.bin/esbuild ../../../tools/gallery/gallery.js --bundle --minify --format=esm --outfile=../../../site/gallery.js
