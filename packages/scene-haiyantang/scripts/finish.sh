#!/usr/bin/env bash
# Input directory contains three original ambientCG 1K-JPG ZIP archives.
set -euo pipefail
output="$(cd "$(dirname "$0")/.." && pwd)/src/assets/finish.webp"
source=$(realpath "${1:?Supply directory with Marble001, Marble025 and Plaster004}")
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
cd "$scratch"
for pair in Marble001:Color Marble025:Displacement Plaster004:Color;do
  archive=${pair%:*}_1K-JPG
  unzip -qq -j "$source/$archive.zip" "${archive}_${pair#*:}.jpg"
done
sha256sum --check <<'CHECK'
953f608af2db75ad55d041bca4626a5a8255eeeb2e7cd18fd2467921b011e90a  Marble001_1K-JPG_Color.jpg
61cd8162d761ac57d7f0be9c3b51175cae1e752a2cd2f05ea54291af11cda603  Marble025_1K-JPG_Displacement.jpg
ea7bcf4c5af54df095300caeb4179a601b9126d08fe38d273fe71075546919f2  Plaster004_1K-JPG_Color.jpg
CHECK
# Keep just scalar fields. Stretch the near-white samples before encoding.
# The G plane carries the narrowest detail, along the luminance axis of WebP.
ffmpeg -loglevel error -nostdin \
  -i Marble001_1K-JPG_Color.jpg -i Marble025_1K-JPG_Displacement.jpg -i Plaster004_1K-JPG_Color.jpg \
  -filter_complex '[0:v]setsar=1,extractplanes=y,lut=y=(val-221)*4+166[r];[1:v]setsar=1,format=gray,lut=y=(val-181)*1.74+146[g];[2:v]setsar=1,extractplanes=y,lut=y=(val-154)*2.95+129[b];[g][b][r]mergeplanes=0x001020:gbrp,scale=640:640:flags=lanczos,format=yuv420p' \
  -frames:v 1 -c:v libwebp -quality 74 -compression_level 6 -threads 1 finish.webp
cp finish.webp "$output"
