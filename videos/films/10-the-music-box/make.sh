#!/bin/bash
# Builds film 10, The Music Box, from nothing: videos/final/10-the-music-box.mp4 and .jpg. Run it from anywhere.
#
# Before: the site built and running on http://localhost:3100 (see videos/kit/film.cjs), Playwright, ffmpeg, fluidsynth and FluidR3_GM.sf2,
# and a Python with numpy, scipy, soundfile, mido and pillow (PYTHON). SCRATCH holds everything made on the way. WAIT is a command put in
# front of the heavy steps, for a computer that is shared.
#   make.sh            everything       make.sh pieces 3 4       draw only those pieces again, then join and finish
set -euo pipefail
cd "$(dirname "$0")/../../.."
FILM=videos/films/10-the-music-box; OUT=videos/final/10-the-music-box; KIT=videos/kit
SCRATCH=${SCRATCH:-/tmp/films/10}; PYTHON=${PYTHON:-$HOME/tts/bin/python}; WAIT=${WAIT:-}
CUTS=(0 12 24 36 48 60); mkdir -p "$SCRATCH/pieces" videos/final

pieces() { # each about 12 s, two at a time
  for n in "$@"; do
    rm -f "$SCRATCH/pieces/$n.mp4"
    $WAIT node $KIT/canvas.cjs $FILM/film.html "$SCRATCH/pieces/$n.mp4" --from "${CUTS[$n]}" --to "${CUTS[$((n + 1))]}" --assets "$SCRATCH" &
    if (( $(jobs -rp | wc -l) >= 2 )); then wait -n; fi
  done; wait
}
if [[ ${1:-} == pieces ]]; then shift; pieces "$@"; else
  rm -rf "$SCRATCH/map" "$SCRATCH/end"; "$PYTHON" $FILM/turn.py "$SCRATCH/turn.json"
  $WAIT node $FILM/footage.cjs "$SCRATCH/turn.json" "$SCRATCH/map/" map 0 840 & $WAIT node $FILM/footage.cjs "$SCRATCH/turn.json" "$SCRATCH/map/" map 840 1680 & wait
  $WAIT node $FILM/footage.cjs "$SCRATCH/turn.json" "$SCRATCH/end/" site 1662 1800
  [[ $(ls "$SCRATCH"/map/*.jpg | wc -l) == 1680 && $(ls "$SCRATCH"/end/*.jpg | wc -l) == 138 ]] || { echo 'some of the footage is missing' >&2; exit 1; }
  node $FILM/probe.cjs "$SCRATCH" "$SCRATCH/beats.json"
  "$PYTHON" $FILM/check.py "$SCRATCH"
  pieces 0 1 2 3 4
fi
$WAIT "$PYTHON" $FILM/sound.py "$SCRATCH" "$SCRATCH/mix.wav"
node -e "require('./$KIT/canvas.cjs').join([0, 1, 2, 3, 4].map((n) => '$SCRATCH/pieces/' + n + '.mp4'), '$SCRATCH/picture.mp4')"
python3 $KIT/finish.py "$SCRATCH/picture.mp4" "$SCRATCH/mix.wav" $OUT.mp4 --cover 0.4 --sheets "$SCRATCH/sheets"
