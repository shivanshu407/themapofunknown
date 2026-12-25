#!/bin/bash
# Film 06, Weigh It, from nothing. Run from anywhere, with the site on http://localhost:3100.
#   videos/films/06-weigh-it/make.sh [voice galaxy site sound picture finish]      with no names, everything in that order
#   PIECES="2 3" videos/films/06-weigh-it/make.sh picture finish                   draw only those pieces again
# FILM_SCRATCH: where frames, sounds and pieces go (default /tmp/films/06).  RUN: a command to put before each heavy job, if the machine is shared.
set -euo pipefail
cd "$(dirname "$0")/../../.."
here=videos/films/06-weigh-it; tmp=${FILM_SCRATCH:-/tmp/films/06}; py=${PY:-$HOME/tts/bin/python}; run=${RUN:-}; mkdir -p "$tmp/pieces" "$tmp/snd"
cuts=(0 10.6 22.2 33.2 44.4 60)                       # the picture is drawn in five pieces and joined without encoding again
steps=${*:-voice galaxy site sound picture finish}
for step in $steps; do case $step in
  voice)   $run "$py" videos/kit/say.py $here/lines.txt "$tmp/voice" --voice am_fenrir --speed 0.80 ;;
  galaxy)  $run "$py" $here/galaxy.py clips "$tmp/galaxy" ;;
  site)    $run node $here/footage.cjs "$tmp" ;;
  sound)   $run "$py" $here/sound.py "$tmp/voice" "$tmp/snd/mix.wav" ;;
  picture) for i in ${PIECES:-1 2 3 4 5}; do $run node videos/kit/canvas.cjs $here/film.html "$tmp/pieces/$i.mp4" --assets "$tmp" --from "${cuts[i-1]}" --to "${cuts[i]}"; done ;;
  finish)  node -e 'const { join } = require("./videos/kit/canvas.cjs"); join(process.argv.slice(2), process.argv[1])' "$tmp/picture.mp4" "$tmp"/pieces/{1,2,3,4,5}.mp4
           $run python3 videos/kit/finish.py "$tmp/picture.mp4" "$tmp/snd/mix.wav" videos/final/06-weigh-it.mp4 --cover 7.0 --sheets "$tmp/sheets" ;;
esac; done
