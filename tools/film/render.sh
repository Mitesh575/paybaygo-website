#!/usr/bin/env bash
# Run from any directory. Build outside the checkout. Never overwrite the site.
set -euo pipefail
tool=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
echo "Rendering to $work"
cd "$work"
mkdir tex shots
ln -s "$tool/../../dist/assets" assets
export OPENBLAS_NUM_THREADS=1
# Older Inkscape builds need xlink on the repeated letters in the wordmark.
sed -e 's|<svg xmlns=|<svg xmlns:xlink="http://www.w3.org/1999/xlink" xmlns=|' -e 's|<use href=|<use xlink:href=|g' assets/brand.svg > tex/print.svg
inkscape tex/print.svg -w 1168 -o "$work/tex/logo.png"
inkscape assets/mark.svg -w 384 -o "$work/tex/mark.png"
"${FONT_PYTHON:-python3}" "$tool/fonts.py"
python3 "$tool/signs.py"
g++ -march=native -ffast-math -O3 -fopenmp -std=c++17 -Wno-narrowing "$tool/render.cpp" -l:libembree4.so.4 -o render
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-9}"
if [[ "${1:-}" == --proof ]]; then
  ./render 1280 720 4 0 4.5 6.5 8.75 12.5 15 19 20.5 22.5 25
  exit 0
fi
python3 "$tool/sound.py"
mapfile -t times < <(python3 -c 'for i in range(612): print(f"{i/24:.5f}")')
./render 1280 720 4 "${times[@]}"
python3 "$tool/composite.py"
python3 "$tool/composite.py" --web
echo "Outputs are in $work"
