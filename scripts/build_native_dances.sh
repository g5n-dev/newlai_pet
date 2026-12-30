#!/bin/bash
# Build and verify only. The separate local installer checks and backs up each
# source package before it can make any change to the active pet directory.
set -euo pipefail
cd "$(dirname "$0")/.."
export NATIVE_BUILD="${NATIVE_BUILD:-$PWD/.pet-runs/direct}"
export RENDERS="${RENDERS:-$NATIVE_BUILD/normal}"
export NODE="${NODE:-node}"
export CHROME_PATH="${CHROME_PATH:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
mkdir -p "$NATIVE_BUILD" "$RENDERS"
# shellcheck disable=SC2046
clang++ -std=c++17 -O3 -Wall -Wextra stage/native/pack.cpp -o "$NATIVE_BUILD/pack" \
  $(pkg-config --libs --cflags libwebpmux libpng libwebp)
# shellcheck disable=SC2046
clang++ -std=c++17 -O3 -Wall -Wextra stage/native/check.cpp -o "$NATIVE_BUILD/check" \
  $(pkg-config --libs --cflags libwebpdemux libpng libwebp)
"$NODE" stage/native/render.mjs
"$NODE" stage/native/package.mjs
"$NODE" stage/native/compare.mjs --raw
"$NODE" stage/native/proof.mjs
"$NODE" stage/native/proof.mjs interactive
"$NODE" stage/native/proof.mjs highland shoulder --intro
"$NODE" stage/native/proof.mjs highland shoulder
"$NODE" stage/native/proof.mjs bw-blank love-options --intro
"$NODE" stage/native/proof.mjs bw-blank love-options
"$NODE" stage/native/proof.mjs bw-cool love-options
if [ "$(uname -s)" = "Darwin" ]; then
  scripts/build_pet_effects.sh
fi
