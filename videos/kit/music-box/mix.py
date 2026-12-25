#!/usr/bin/env python3
"""Rough mix of film 10's score: fluidsynth plays music-box.mid, numpy adds the sub under the deep notes and the water, ffmpeg sets the level.
  python3 mix.py [out.wav]     needs fluidsynth, FluidR3_GM.sf2, ffmpeg, numpy, soundfile"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np, soundfile as sf
here = pathlib.Path(__file__).parent; out = sys.argv[1] if len(sys.argv) > 1 else str(here / 'rough-mix.wav'); sr, LEN = 48000, 60.0
tmp = tempfile.mkdtemp(); subprocess.run(['fluidsynth', '-ni', '-g', '0.55', '-F', f'{tmp}/a.wav', '-r', str(sr), '/usr/share/sounds/sf2/FluidR3_GM.sf2', str(here / 'music-box.mid')], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
a, _ = sf.read(f'{tmp}/a.wav'); N = int(LEN * sr); a = np.pad(a, ((0, max(0, N - len(a))), (0, 0)))[:N]; t = np.arange(N) / sr; m = a / np.abs(a).max() * .7
for n in json.load(open(here / 'notes.json'))['notes']:
    if n['midi'] < 41:                                     # a plucked cable: the note itself, its octave and its twelfth, so it is still there on a phone speaker
        f = 440 * 2 ** ((n['midi'] - 69) / 12); u = t - n['t']; k = u >= 0; u = u[k]; e = (1 - np.exp(-u / .006))
        s = e * (.20 * np.sin(2 * np.pi * f * u) * np.exp(-u / 2.2) + .12 * np.sin(4 * np.pi * f * u) * np.exp(-u / 1.5) + .06 * np.sin(6 * np.pi * f * u) * np.exp(-u / .9)); m[k] += s[:, None]
g = np.random.default_rng(66); w = g.normal(0, 1, (N, 2)); W = np.fft.rfft(w, axis=0); f = np.fft.rfftfreq(N, 1 / sr)[:, None]; W *= 1 / np.sqrt(np.maximum(f, 30)) * np.exp(-(f / 420) ** 2); w = np.fft.irfft(W, N, axis=0); w /= np.abs(w).max()      # still water
under = np.interp(t, [0, 40.3, 41.2, 43.2, 46.4, 48.0, 50.4, 52.0, 60], [1, 1, .5, .12, .12, 1, 1, .12, .1]); m += w * .035 * under[:, None]
fade = np.interp(t, [0, 59.0, 60], [1, 1, 0]); sf.write(f'{tmp}/m.wav', m * fade[:, None] * .8, sr)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/m.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=14', '-ar', str(sr), out], check=True); print(out)
