#!/bin/bash
# Builds "Stops at 38" from nothing. Run it from the top folder of the repository, with the site at http://localhost:3100
# (node scripts/dev-server.mjs dist 3100). See videos/README.md for what has to be installed.
#   videos/films/08-stops-at-38/make.sh [voice|page|picture|sound|finish]     one step, or all of them in order
# FILM_TMP is the scratch folder (/tmp/films/08). Pieces of picture that are there already are kept: delete one to draw it again.
# RUN may hold a command to put in front of the heavy steps. PY is a python with kokoro-onnx, numpy, scipy and soundfile.
set -euo pipefail
SRC=videos/films/08-stops-at-38; TMP=${FILM_TMP:-/tmp/films/08}; OUT=videos/final/08-stops-at-38.mp4; PY=${PY:-$HOME/tts/bin/python}; RUN=${RUN:-}
CUTS=(0 6.3 12.6 18.5 25.2 28.3 33.2 38 40 42.7 52.7 56.1 60)      # one piece for each shot or two. 38 has to be one of them
mkdir -p "$TMP/pieces"

voice() { $RUN "$PY" videos/kit/say.py $SRC/lines.txt "$TMP/voice" --voice bm_george --speed 0.9; }
page() { $RUN node $SRC/footage.cjs "$TMP/page/"; }
draw() { # every second piece from number $1
  for ((i = $1; i < ${#CUTS[@]} - 1; i += 2)); do
    f=$TMP/pieces/$(printf %02d $i).mp4; [ -f "$f" ] && continue
    if ((i < 8)); then $RUN node $SRC/grey.cjs "$f.part.mp4" ${CUTS[i]} ${CUTS[i + 1]} "$TMP"       # black and white up to 0:40
    else $RUN node videos/kit/canvas.cjs $SRC/film.html "$f.part.mp4" --assets "$TMP" --from ${CUTS[i]} --to ${CUTS[i + 1]}; fi
    mv "$f.part.mp4" "$f"
  done
}
picture() {
  draw 0 & a=$!; draw 1 & b=$!; wait $a; wait $b
  for f in "$TMP"/pieces/[0-9][0-9].mp4; do echo "file '$f'"; done > "$TMP/pieces/list.txt"
  ffmpeg -v error -y -f concat -safe 0 -i "$TMP/pieces/list.txt" -c copy "$TMP/picture.mp4"
}
sound() { $RUN "$PY" $SRC/sound.py "$TMP/voice" "$TMP/mix.wav"; }
finish() {
  "$PY" $SRC/finish.py "$TMP/picture.mp4" "$TMP/mix.wav" $OUT "$TMP"
  $RUN node videos/kit/canvas.cjs $SRC/cover.html "$TMP/cover/" --assets "$TMP" --still 30; cp "$TMP/cover/030.00.jpg" "${OUT%.mp4}.jpg"
}

if [ $# -gt 0 ]; then "$1"; else voice; page; picture; sound; finish; fi
