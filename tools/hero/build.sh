#!/bin/sh
# Builds site/hero.js. Needs the packages of examples/remotion/project.
cd "$(dirname "$0")/../../examples/remotion/project" && NODE_PATH="$PWD/node_modules" node_modules/.bin/esbuild ../../../tools/hero/hero.js --bundle --minify --format=esm --outfile=../../../site/hero.js
