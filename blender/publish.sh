#!/usr/bin/env bash
# Turns the renders in out/ into the files the site serves. Needs ffmpeg. Usage: publish.sh [wide|tall|clips|stills]...
set -euo pipefail
cd "$(dirname "$0")"
site=../web/public/vault
quiet="ffmpeg -v error -y"
for part in "$@"; do
  case $part in
    wide | tall)
      mkdir -p $site/$part
      find out/$part -name '*.webp' -print0 | xargs -0 -P 4 -I{} sh -c 'ffmpeg -v error -y -i "$1" -vf scale=iw*0.9:-2 -c:v libwebp -quality 66 "$2/$(basename "$1")" </dev/null' _ {} $site/$part
      ;;
    clips)
      for folder in out/clips/*/; do
        name=$(basename "$folder")
        [ "$(ls "$folder" | wc -l)" -ge 96 ] || continue
        # The loop is rendered to 96 frames, and frame 97 would be frame 1 again.
        $quiet -framerate 24 -i "$folder%04d.png" -c:v libx264 -crf 23 -preset slow -pix_fmt yuv420p -movflags +faststart -an $site/$name.mp4
        $quiet -framerate 24 -i "$folder%04d.png" -c:v libvpx-vp9 -crf 34 -b:v 0 -row-mt 1 -pix_fmt yuv420p -an $site/$name.webm
        $quiet -i "${folder}0045.png" -c:v libwebp -quality 80 $site/$name.webp
        $quiet -i "${folder}0045.png" -vf scale=280:-1 -c:v libwebp -quality 80 $site/$name-tile.webp
      done
      ;;
    stills)
      $quiet -i out/stills/coin.png -vf scale=640:-1 -c:v libwebp -quality 86 $site/coin.webp
      $quiet -i out/stills/boxes.png -c:v libwebp -quality 76 $site/boxes.webp
      ;;
  esac
done
