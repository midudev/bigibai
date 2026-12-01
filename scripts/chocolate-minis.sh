#!/bin/sh
# Las figuras 3D de la fábrica solo leen unas decenas de filas de cada chocolatina
set -e
cd "$(dirname "$0")/../public/2026/chocolates"
mkdir -p mini
for f in *.webp; do
  magick "$f" -resize 20% -quality 90 -define webp:alpha-quality=100 "mini/$f"
done
