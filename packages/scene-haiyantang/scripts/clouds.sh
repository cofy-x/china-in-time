#!/usr/bin/env bash
# Rebuild the packed, non-colour sky texture from the procedural density field.
set -euo pipefail
cd "$(dirname "$0")/.."
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
"${CXX:-g++}" -std=c++17 -O3 -ffp-contract=off -fopenmp scripts/clouds.cpp -o "$scratch/sky"
OMP_NUM_THREADS=${OMP_NUM_THREADS:-16} "$scratch/sky" 3072 17860317 | \
  ffmpeg -loglevel error -nostdin -i pipe:0 -frames:v 1 -c:v libwebp -quality 94 \
    -compression_level 6 -threads 1 "$scratch/clouds.webp"
cp "$scratch/clouds.webp" src/assets/clouds.webp
