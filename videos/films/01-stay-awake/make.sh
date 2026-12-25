#!/bin/bash
# Builds film 01 from nothing. Run from the top folder of the repository, with the site served at http://localhost:3100.
#   videos/films/01-stay-awake/make.sh                  everything
#   videos/films/01-stay-awake/make.sh pieces 3 4       only these pieces of picture again, then:  make.sh join
# Steps: voice site pieces join sound finish. SLOT is an optional command put in front of heavy work, PY a python with kokoro-onnx, scipy and soundfile.
set -euo pipefail
export FILM_TMP=${FILM_TMP:-/tmp/films/01}
HERE=videos/films/01-stay-awake NAME=01-stay-awake PY=${PY:-$HOME/tts/bin/python} SLOT=${SLOT:-}
# The picture is cut where the lids are shut, so a repair touches only its own piece. Frames.
CUTS=(0 120 260 380 543 801 931 1088 1246 1555)

voice() { $SLOT "$PY" videos/kit/say.py $HERE/lines.txt "$FILM_TMP/voice/" --voice bm_fable --speed 0.93; }
site() { $SLOT node $HERE/site.cjs; }
piece() { local a=${CUTS[$1]} b=${CUTS[$1 + 1]}; $SLOT node videos/kit/canvas.cjs $HERE/film.html "$FILM_TMP/pieces/$1.mp4" --assets "$FILM_TMP" --from "$(awk "BEGIN{printf \"%.6f\", $a/30}")" --to "$(awk "BEGIN{printf \"%.6f\", $b/30}")"; }
pieces() { mkdir -p "$FILM_TMP/pieces"; local all=("$@"); [ $# -gt 0 ] || all=(0 1 2 3 4 5 6 7 8); for i in "${all[@]}"; do piece "$i"; done; }
join() { node -e 'const { join } = require(process.cwd() + "/videos/kit/canvas.cjs"), d = process.env.FILM_TMP; join([...Array(9).keys()].map((i) => `${d}/pieces/${i}.mp4`), `${d}/picture.mp4`)'; }
sound() { $SLOT "$PY" $HERE/sound.py; }
finish() {
  python3 videos/kit/finish.py "$FILM_TMP/picture.mp4" "$FILM_TMP/mix.wav" videos/final/$NAME.mp4 --sheets "$FILM_TMP/sheets"
  # The cover is frame 388 with the title set in the violet, which the film itself never shows. Frame 1600 of the page draws it.
  node videos/kit/canvas.cjs $HERE/film.html "$FILM_TMP/cover/" --assets "$FILM_TMP" --still 53.333333
  cp "$FILM_TMP"/cover/*.jpg videos/final/$NAME.jpg
}
if [ $# -eq 0 ]; then voice; site; pieces; join; sound; finish; else "$@"; fi
