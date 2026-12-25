#!/bin/bash
# Makes film 05 from nothing. Needs the site running at http://localhost:3100 (see the production notes in the script) and Python with numpy and scipy.
#   videos/films/05-one-of-these-lines-is-false/make.sh [piece ...]     with piece numbers, only those are drawn again
# FILM_SCRATCH: where frames, pieces and sound go (default /tmp/films/05). FILM_SLOT: a command put before every heavy job, to share a machine. FILM_PYTHON: that Python.
set -euo pipefail
cd "$(dirname "$0")/../../.."
NAME=05-one-of-these-lines-is-false; SRC=videos/films/$NAME; export FILM_SCRATCH=${FILM_SCRATCH:-/tmp/films/05}; S=$FILM_SCRATCH; SLOT=${FILM_SLOT:-}; PY=${FILM_PYTHON:-python3}
mkdir -p "$S/pieces"
# where the picture is cut into pieces, always at a wipe or a flight, in seconds
CUTS=(0 9.6 21.4 31.7 37.35 46.35 55)
piece() { local n=$1; $SLOT node videos/kit/canvas.cjs $SRC/film.html "$S/pieces/$n.mp4" --fps 60 --assets "$S" --from "${CUTS[$((n - 1))]}" --to "${CUTS[$n]}" --jobs 1; }

node $SRC/check.mjs > /dev/null                                    # every corner on its line, or stop here
[ "$(ls "$S/site" 2>/dev/null | wc -l)" -eq 951 ] || $SLOT node $SRC/footage.cjs
WANT=("$@"); [ $# -gt 0 ] || WANT=(1 2 3 4 5 6)
lane() { for n in "$@"; do piece "$n"; done; }
A=(); B=(); for i in "${!WANT[@]}"; do if ((i % 2)); then B+=("${WANT[$i]}"); else A+=("${WANT[$i]}"); fi; done
lane "${A[@]}" & P=$!; [ ${#B[@]} -eq 0 ] || lane "${B[@]}"; wait $P  # two pieces at a time

node $SRC/score.mjs "$S/score.json"; $SLOT "$PY" $SRC/sound.py "$S/score.json" "$S/mix.wav"
node -e "require('./videos/kit/canvas.cjs').join([1, 2, 3, 4, 5, 6].map((n) => '$S/pieces/' + n + '.mp4'), '$S/picture.mp4')"
$SLOT python3 videos/kit/finish.py "$S/picture.mp4" "$S/mix.wav" "videos/final/$NAME.mp4" --cover 0.90 --sheets "$S/sheets"
