#!/usr/bin/env bash
# Turns the renders in out/ into the files the site serves. Needs ffmpeg. Usage: publish.sh [hero|wide|tall|clips|stills]...
set -euo pipefail
cd "$(dirname "$0")"
site=../web/public/vault
quiet="ffmpeg -v error -y"
for part in "$@"; do
  case $part in
    hero)
      python lay.py out/hero out/hero-laid
      # The colours are tagged, so that a browser has less to guess.
      tags="scale=864:864:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709"
      $quiet -framerate 24 -i out/hero-laid/%04d.png -vf "$tags" -c:v libx264 -crf 20 -preset slow -movflags +faststart -an $site/hero.mp4
      $quiet -framerate 24 -i out/hero-laid/%04d.png -vf "$tags" -c:v libvpx-vp9 -crf 28 -b:v 0 -row-mt 1 -an $site/hero.webm
      $quiet -i out/hero-laid/0001.png -vf scale=864:-1 -c:v libwebp -quality 86 $site/hero.webp
      # Phones show the bird alone, on a clear background, and let the page move it.
      python -c "import sys; from PIL import Image; Image.open('out/hero-laid/still.webp').convert('RGBA').resize((864, 864), Image.LANCZOS).save(sys.argv[1], quality=76, alpha_quality=80, method=6)" $site/hero-still.webp
      ;;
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
      done
      ;;
    stills)
      $quiet -i out/stills/coin.png -vf scale=640:-1 -c:v libwebp -quality 86 $site/coin.webp
      $quiet -i out/clips/dial/0050.png -vf scale=640:-1 -c:v libwebp -quality 60 $site/dial-header.webp
      $quiet -i out/stills/boxes.png -c:v libwebp -quality 76 $site/boxes.webp
      ;;
  esac
done
