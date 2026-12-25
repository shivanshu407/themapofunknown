#!/bin/bash
# Makes "The Middle of the Night" from nothing. Run from anywhere, with the site on http://localhost:3100 (see the notes in videos/kit/film.cjs).
#   make.sh               everything that is not there yet
#   make.sh picture 4 5   draws pieces 4 and 5 again          make.sh sound         only the sound          make.sh join    puts it together
# FILM_TMP  scratch folder, /tmp/films/03 if not set      SLOT  a command to put before heavy jobs      PY  a python with kokoro-onnx, numpy, scipy, soundfile
set -euo pipefail
cd "$(dirname "$0")/../../.."; ME=videos/films/03-the-middle-of-the-night; TMP=${FILM_TMP:-/tmp/films/03}; PY=${PY:-$HOME/tts/bin/python}; SLOT=${SLOT:-}; NAME=03-the-middle-of-the-night
mkdir -p "$TMP/pieces"
# one piece a shot, first and last frame at 30 a second
PIECES=("0 288" "288 678" "678 822" "822 996" "996 1113" "1113 1302" "1302 1545" "1545 1926" "1926 2250")
voice()   { $SLOT "$PY" videos/kit/say.py $ME/lines.txt "$TMP/voice" --voice af_nicole --speed 1.1; }
coast()   { npm i --silent --no-audit --no-fund --prefix "$TMP/geo" world-atlas@2.0.2; node $ME/coast.mjs "$TMP/geo/node_modules/world-atlas/land-10m.json" "$TMP/coast.json"; }
footage() { $SLOT node $ME/footage.cjs "$TMP"; }
picture() { for i in "$@"; do read -r a b <<<"${PIECES[$i]}"; $SLOT node videos/kit/canvas.cjs $ME/film.html "$TMP/pieces/$i.mp4" --assets "$TMP" --from "$(awk "BEGIN{printf \"%.8f\", $a/30}")" --to "$(awk "BEGIN{printf \"%.8f\", $b/30}")" --jobs 1 | tee "$TMP/pieces/$i.txt"; done; }
sound()   { $SLOT "$PY" $ME/sound.py "$TMP"; }
join()    { node -e "require('./videos/kit/canvas.cjs').join(process.argv.slice(2), process.argv[1])" "$TMP/picture.mp4" $(for i in "${!PIECES[@]}"; do echo "$TMP/pieces/$i.mp4"; done); $SLOT python3 videos/kit/finish.py "$TMP/picture.mp4" "$TMP/mix.wav" "videos/final/$NAME.mp4" --cover 0 --sheets "$TMP/sheets"; }
if [ $# -gt 0 ]; then "$@"; exit; fi
[ -f "$TMP/voice/timings.json" ] || voice
[ -f "$TMP/coast.json" ] || coast
[ -f "$TMP/site.json" ] || footage
for i in "${!PIECES[@]}"; do [ -f "$TMP/pieces/$i.mp4" ] || picture "$i"; done
sound; join
