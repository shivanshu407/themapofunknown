#!/bin/bash
# Makes One of These Comes Back from nothing. Run it from anywhere, with the site running on http://localhost:3100 (see videos/README.md).
#   videos/films/02-one-of-these-comes-back/make.sh            everything that is not in the scratch folder yet
# To do a part again, delete its file there first: voice/, sim/, site.json, pieces/05.mp4 ...
# SCRATCH  where the frames, wavs and pieces go (default /tmp/films/02)      RUN  a command to put before every heavy one (default none)      JOBS  pieces drawn side by side (default 2)
set -euo pipefail
cd "$(dirname "$0")/../../.."
export SCRATCH=${SCRATCH:-/tmp/films/02}; F=videos/films/02-one-of-these-comes-back; PY=${PY:-$HOME/tts/bin/python}; RUN=${RUN:-}; NAME=02-one-of-these-comes-back
mkdir -p "$SCRATCH/pieces"

[ -f "$SCRATCH/voice/timings.json" ] || $RUN "$PY" videos/kit/say.py $F/lines.txt "$SCRATCH/voice" --voice af_heart --speed 0.86
[ -f "$SCRATCH/sim/runs.json" ] || { $RUN node --no-warnings $F/check.mjs; $RUN node --no-warnings $F/simulate.mjs; }
[ -f "$SCRATCH/site.json" ] || $RUN node $F/site.cjs

# One piece for each place in the film: name, from, to.
export F RUN
piece() { [ -f "$SCRATCH/pieces/$1.mp4" ] || $RUN node $F/render.cjs "$SCRATCH/pieces/$1.mp4" "$2" "$3"; }
export -f piece
xargs -P "${JOBS:-2}" -L 1 bash -c 'piece "$@"' _ <<'P'
01 0 4.7
02 4.7 10.8
03 10.8 16.85
04 16.85 22.6
05 22.6 28.4
06 28.4 34.05
07 34.05 41.3
08 41.3 46.4
09 46.4 51.4
10 51.4 60.15
11 60.15 68.3
12 68.3 76.8
P
node -e "const { join } = require('./videos/kit/canvas.cjs'); join(process.argv.slice(2), process.argv[1])" "$SCRATCH/picture.mp4" "$SCRATCH"/pieces/{01,02,03,04,05,06,07,08,09,10,11,12}.mp4

$RUN "$PY" $F/sound.py
python3 videos/kit/finish.py "$SCRATCH/picture.mp4" "$SCRATCH/mix.wav" "videos/final/$NAME.mp4" --sheets "$SCRATCH/sheets"
# The cover comes straight from the page. Taken from the film by finish.py its yellow would be duller, because JPEG and the film mix colours by different rules.
$RUN node videos/kit/canvas.cjs $F/film.html "$SCRATCH/cover/" --assets "$SCRATCH" --fps 60 --still 2.7
cp "$SCRATCH/cover/002.70.jpg" "videos/final/$NAME.jpg"
