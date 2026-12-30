#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
src="stage/native/macos"
app="${NATIVE_BUILD:-$PWD/.pet-runs/direct}/牛来特效.app"
contents="$app/Contents"
bin="$contents/MacOS/NiulaiEffects"
mkdir -p "$contents/MacOS" "$contents/Resources"
cp "$src/Info.plist" "$contents/Info.plist"
"${NODE:-node}" --input-type=module <<'JS' > "$contents/Resources/motion.json"
import {score} from "./stage/native/score.mjs";
import {sprays,closingHearts} from "./stage/src/lights.js";
const {durationMs,tracks}=score();
const blossoms=sprays.map(s=>({...s,heart:closingHearts(s.beat/4)}));
process.stdout.write(JSON.stringify({durationMs,tracks,blossoms}));
JS
plutil -lint "$contents/Info.plist"
swiftc -O -target "$(uname -m)-apple-macosx13.0" -framework AppKit -framework CoreGraphics -lsqlite3 \
  "$src/Anchor.swift" "$src/Sparks.swift" "$src/main.swift" -o "$bin"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
"$bin" --check
"$bin" --probe
proof="${PROOF:-$PWD/dist/Pets/原画核对}"
mkdir -p "$proof"
for action in 启动特效 只关特效; do
  /bin/zsh -n "$src/$action.command"
  /usr/bin/install -m 755 "$src/$action.command" "$proof/$action.command"
done
