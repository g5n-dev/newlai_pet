#!/bin/zsh
set -eu
app="$HOME/Library/Application Support/Niulai/PetEffects/牛来特效.app"
exec "$app/Contents/MacOS/NiulaiEffects" --stop
