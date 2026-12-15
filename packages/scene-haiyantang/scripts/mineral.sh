#!/usr/bin/env bash
# Input: unmodified public Rock020_1K-JPG.zip from ambientCG. Never pack the archive.
set -euo pipefail
output="$(cd "$(dirname "$0")/.." && pwd)/src/assets/mineral.webp"
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
source=$(realpath "${1:?Supply an ambientCG Rock020_1K-JPG.zip archive}")
cd "$scratch"
unzip -qq -j "$source" Rock020_1K-JPG_Color.jpg Rock020_1K-JPG_NormalGL.jpg
sha256sum --check <<'CHECK'
bc8f1967ffabbfdeb100f76aa1c45b1d3113017bed41a4744e4e46ad3f94333f  Rock020_1K-JPG_Color.jpg
30bc78eb34d5e3834feb4b0117465a7dc7fb41eab04d1506d19b94b462d1e74a  Rock020_1K-JPG_NormalGL.jpg
CHECK
# The planar output order of gbrp is G, B, R. The browser unpacks .r as
# luminance and .bg as signed XY normal components. Sample as data, not sRGB.
ffmpeg -loglevel error -nostdin -i Rock020_1K-JPG_Color.jpg -i Rock020_1K-JPG_NormalGL.jpg \
  -filter_complex '[0:v]setsar=1,extractplanes=y[v];[1:v]setsar=1,format=gbrp,extractplanes=g+r[g][r];[g][r][v]mergeplanes=0x001020:gbrp,scale=768:768:flags=lanczos,format=yuv420p' \
  -frames:v 1 -c:v libwebp -quality 77 -compression_level 6 -threads 1 mineral.webp
cp mineral.webp "$output"
