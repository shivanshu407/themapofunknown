#!/bin/bash
# Makes "Say Stop" from nothing. Run it from the top of the repository, with the site running at http://localhost:3100.
#   videos/films/04-say-stop/make.sh                 everything
#   videos/films/04-say-stop/make.sh picture 2 5     only these pieces of the picture (0 to 7), then join, sound and finish
#   videos/films/04-say-stop/make.sh sound           only the sound, then finish
# FILM_TMP is the scratch folder. SLOT is put in front of the heavy commands, for a machine that is shared.
set -euo pipefail
FILM=videos/films/04-say-stop; NAME=04-say-stop
export FILM_TMP=${FILM_TMP:-/tmp/films/04}; SLOT=${SLOT:-}; PY=${PY:-$HOME/tts/bin/python}
CUTS=(0 8 16 24 35 45 56.3 65.7 69)   # the picture is drawn in eight pieces and joined without encoding again
step=${1:-all}; shift || true
mkdir -p "$FILM_TMP/pieces" videos/final

if [ "$step" = all ]; then
  $SLOT $PY videos/kit/say.py $FILM/lines.txt "$FILM_TMP/voice/" --voice af_bella --speed 0.82
  $SLOT node $FILM/footage.cjs
fi
if [ "$step" = all ] || [ "$step" = picture ]; then
  for i in ${@:-0 1 2 3 4 5 6 7}; do
    $SLOT node videos/kit/canvas.cjs $FILM/film.html "$FILM_TMP/pieces/$i.mp4" --assets "$FILM_TMP" --from ${CUTS[$i]} --to ${CUTS[$((i + 1))]} --jobs 1
  done
  [ -n "${ONLY_PIECES:-}" ] && exit 0
fi
node -e "require('./videos/kit/canvas.cjs').join([0,1,2,3,4,5,6,7].map((i) => process.env.FILM_TMP + '/pieces/' + i + '.mp4'), process.env.FILM_TMP + '/picture.mp4')"
if [ "$step" = all ] || [ "$step" = sound ]; then $SLOT $PY $FILM/sound.py "$FILM_TMP"; fi
$SLOT python3 videos/kit/finish.py "$FILM_TMP/picture.mp4" "$FILM_TMP/mix.wav" videos/final/$NAME.mp4 --cover 0 --sheets "$FILM_TMP/sheets"
# finish.py writes its cover without changing bt709 into the colours a JPEG means, which turns the bricks crimson. So the cover is taken again.
ffmpeg -v error -y -i videos/final/$NAME.mp4 -frames:v 1 -vf 'scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=pc,format=yuvj420p' -q:v 2 videos/final/$NAME.jpg
