#!/bin/bash
# Build against AppKit and WebKit only. No installer, login item or network.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
work="$(mktemp -d "$PWD/dist/.stage-XXXXXXXX")"
trap 'rm -rf "$work"' EXIT
app="$work/牛来舞厅.app"
bin="$app/Contents/MacOS/NiulaiStage"
resources="$app/Contents/Resources"
iconset="$work/Stage.iconset"
mkdir -p "$resources" "$(dirname "$bin")" "$iconset"
cp stage/macos/Info.plist "$app/Contents"
plutil -lint "$app/Contents/Info.plist"
cp stage/macos/overlay.{html,js} gallery/live.js gallery/brand.svg LICENSE SOURCE_ATTRIBUTION.md "$resources"
for pet in pets/niulai-*-encore-v2; do
    (cd "$pet" && shasum -a 256 -c SHA256SUMS >/dev/null)
    mkdir -p "$resources/$(basename "$pet")"
    cp "$pet"/{spritesheet.webp,LICENSE,SOURCE_ATTRIBUTION.md} "$resources/$(basename "$pet")"
done

# Convert the existing vector logo to each native icon scale.
sed -e 's/height="52"/height="60"/' -e 's/viewBox="0 0 60 52"/viewBox="-3 -7 66 66"/' gallery/brand.svg > "$work/icon.svg"
for size in 16 32 128 256 512; do
    sips -s format png -Z "$size" "$work/icon.svg" --out "$iconset/icon_${size}x${size}.png" >/dev/null
    sips -s format png -Z "$((size * 2))" "$work/icon.svg" --out "$iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$iconset" -o "$resources/Stage.icns"
for arch in arm64 x86_64; do
    xcrun swiftc -swift-version 5 -O -target "$arch-apple-macosx13.0" stage/macos/main.swift -o "$work/$arch"
done
xcrun lipo -create "$work/arm64" "$work/x86_64" -output "$bin"
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
if [[ "${1:-}" == "--check" ]]; then "$bin" --check; fi
ditto -c -k --keepParent --norsrc "$app" "$work/niulai-stage-mac.zip"
# Replace only an output previously built by this script.
target="$PWD/dist/牛来舞厅.app"
if [[ -e "$target" ]]; then
    [[ "$(plutil -extract CFBundleIdentifier raw "$target/Contents/Info.plist")" == local.niulai.stage ]]
    mv "$target" "$work/old.app"
fi
mv "$app" "$target"
mv "$work/niulai-stage-mac.zip" dist/
echo "$target"
