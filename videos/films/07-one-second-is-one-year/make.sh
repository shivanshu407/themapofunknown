#!/bin/bash
# Rebuilds the film from nothing. Run it from anywhere; the site must be running:  node scripts/dev-server.mjs dist 3100 &
#   SCRATCH=/tmp/films/07   where frames, wavs and pieces go. A piece that is already there is kept: delete it to draw it again.
#   SLOT=/tmp/films/slot    optional: a command put in front of every heavy step, for a machine that is shared
#   PYTHON=~/tts/bin/python the Python that has kokoro-onnx, numpy, scipy and soundfile
set -euo pipefail
cd "$(dirname "$0")/../../.."
NAME=07-one-second-is-one-year HERE=videos/films/$NAME
export SCRATCH=${SCRATCH:-/tmp/films/07}; SLOT=${SLOT:-} PYTHON=${PYTHON:-$HOME/tts/bin/python}
mkdir -p "$SCRATCH/pieces"

[ -f "$SCRATCH/voice/timings.json" ] || $SLOT "$PYTHON" videos/kit/say.py $HERE/lines.txt "$SCRATCH/voice" --voice am_michael --speed 0.8
[ -f "$SCRATCH/coming/00000.jpg" ] || $SLOT node $HERE/footage.cjs still
[ -f "$SCRATCH/work/00509.jpg" ] || $SLOT node $HERE/footage.cjs work

# the picture, in pieces, two at a time
CUTS=(0 9 18 27 36 45 54 61 68 76)
half() { for ((i = $1; i < ${#CUTS[@]} - 1; i += 2)); do
  p=$SCRATCH/pieces/$i.mp4; [ -f "$p" ] || { $SLOT node videos/kit/canvas.cjs $HERE/film.html "$p.part.mp4" --fps 60 --assets "$SCRATCH" --from ${CUTS[i]} --to ${CUTS[i + 1]}; mv "$p.part.mp4" "$p"; }
done; }
half 0 & half 1 & wait
node -e "const { join } = require('./videos/kit/canvas.cjs'), s = process.env.SCRATCH; join([...Array(${#CUTS[@]} - 1).keys()].map((i) => s + '/pieces/' + i + '.mp4'), s + '/picture.mp4')"

# the sound, from the same cues
node $HERE/cues.mjs > "$SCRATCH/cues.json"
$SLOT "$PYTHON" $HERE/sound.py "$SCRATCH/cues.json" "$SCRATCH/voice" "$SCRATCH/mix.wav"
python3 videos/kit/finish.py "$SCRATCH/picture.mp4" "$SCRATCH/mix.wav" videos/final/$NAME.mp4 --sheets "$SCRATCH/sheets"
# the cover, with its colours turned back from bt709 to what a JPEG means
ffmpeg -v error -y -i videos/final/$NAME.mp4 -frames:v 1 -vf "scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=pc,format=yuvj444p" -q:v 2 videos/final/$NAME.jpg
