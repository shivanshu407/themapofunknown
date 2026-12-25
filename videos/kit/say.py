#!/usr/bin/env python3
"""Speaks a script with Kokoro and tells you exactly how long every line takes.

Set up once:
  python3 -m venv ~/tts && ~/tts/bin/pip install kokoro-onnx soundfile numpy
  (the two model files, 354 MB, are fetched from GitHub the first time)
Use:
  ~/tts/bin/python say.py lines.txt out/ --voice bf_emma --speed 0.95
lines.txt has one line per caption:   v1 | This is the middle of the night.
Writes out/v1.wav and so on (24 kHz mono, silence trimmed) and out/timings.json: [{"id", "text", "seconds"}].
Long lines read better as one sentence each. Spell odd names the way they sound; captions keep the real spelling.
"""
import argparse, json, os, pathlib, urllib.request
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ap = argparse.ArgumentParser()
ap.add_argument('lines'); ap.add_argument('out'); ap.add_argument('--voice', default='bf_emma'); ap.add_argument('--speed', type=float, default=0.95)
a = ap.parse_args()
home = pathlib.Path(os.environ.get('KOKORO_HOME', pathlib.Path.home() / '.cache/kokoro')); home.mkdir(parents=True, exist_ok=True)
for f in ('kokoro-v1.0.onnx', 'voices-v1.0.bin'):
    if not (home / f).exists():
        part = home / (f + '.part')
        urllib.request.urlretrieve(f'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/{f}', part); part.rename(home / f)
k = Kokoro(str(home / 'kokoro-v1.0.onnx'), str(home / 'voices-v1.0.bin'))
out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True); rows = []
for line in pathlib.Path(a.lines).read_text(encoding='utf8').splitlines():
    if '|' not in line or line.lstrip().startswith('#'): continue
    i, text = (x.strip() for x in line.split('|', 1))
    s, sr = k.create(text, voice=a.voice, speed=a.speed, lang='en-gb' if a.voice[0] == 'b' else 'en-us')
    loud = np.flatnonzero(np.abs(s) > 0.006)
    s = s[max(0, loud[0] - int(0.03 * sr)):loud[-1] + int(0.09 * sr)]
    fade = int(0.012 * sr); s[-fade:] = s[-fade:] * np.linspace(1, 0, fade)
    sf.write(out / f'{i}.wav', s, sr); rows.append({'id': i, 'text': text, 'seconds': round(len(s) / sr, 2)}); print(f"{i:>5} {rows[-1]['seconds']:6.2f}  {text}")
(out / 'timings.json').write_text(json.dumps(rows, indent=1, ensure_ascii=False))
n = sum(len(r['text'].split()) for r in rows); t = sum(r['seconds'] for r in rows)
print(f'{len(rows)} lines, {n} words, {t:.1f} s of speech, {n / t * 60:.0f} words a minute')
