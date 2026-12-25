#!/bin/bash
# Makes "One More, Then Sleep" from nothing. Run from anywhere, with the site at http://localhost:3100 (see videos/README.md).
#   make.sh                 everything
#   make.sh voice|sea|phone|sound|picture [pieces...]|finish      one step again; pieces are numbers from the list below
# FILM_SCRATCH is where the frames, wavs and pieces go. FILM_SLOT can be a command that waits for its turn on a shared machine.
set -e
here=$(cd "$(dirname "$0")" && pwd); cd "$here/../../.."; src=${here#"$PWD"/}; name=$(basename "$here")
export FILM_SCRATCH=${FILM_SCRATCH:-/tmp/films/09}; tmp=$FILM_SCRATCH; slot=${FILM_SLOT:-}; py=${FILM_PYTHON:-$HOME/tts/bin/python}; mkdir -p "$tmp"
pieces=(0,13.8 13.8,31.5 31.5,43.4 43.4,59.2 59.2,76 76,84)   # seconds: the shark, the animals and arrows, Yes, the sink, the rise and the map, the phone

voice()   { $slot "$py" videos/kit/say.py "$src/lines.txt" "$tmp/voice" --voice bf_emma --speed 0.76; }
sea()     { rm -rf "$tmp/sea"; $slot node "$src/footage.cjs" sea; }
phone()   { rm -rf "$tmp/phone"; $slot node "$src/footage.cjs" phone; }
sound()   { node "$src/strokes.cjs" "$tmp/strokes.json"; $slot "$py" "$src/sound.py" "$tmp/voice" "$tmp/strokes.json" "$tmp/mix.wav"; }
picture() { for i in ${@:-1 2 3 4 5 6}; do IFS=, read -r a b <<< "${pieces[$((i - 1))]}"; $slot node videos/kit/canvas.cjs "$src/film.html" "$tmp/piece-$i.mp4" --assets "$tmp" --from "$a" --to "$b" --jobs 1; done; }
finish()  { node -e 'require("./videos/kit/canvas.cjs").join(process.argv.slice(2), process.argv[1])' "$tmp/picture.mp4" "$tmp"/piece-{1,2,3,4,5,6}.mp4
            $slot python3 videos/kit/finish.py "$tmp/picture.mp4" "$tmp/mix.wav" "videos/final/$name.mp4" --cover 1.8 --sheets "$tmp/sheets"; }

if [ $# -gt 0 ]; then step=$1; shift; "$step" "$@"; else voice; sea; phone; sound; picture; finish; fi
