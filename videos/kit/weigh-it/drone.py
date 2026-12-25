#!/usr/bin/env python3
"""The sound under film 06: the four open strings of a cello. The lowest one is the weight nobody can see.
  python3 drone.py out.wav      needs mido, numpy, soundfile, fluidsynth and FluidR3_GM.sf2"""
import subprocess, sys, tempfile
import mido, numpy as np, soundfile as sf
C2, G2, D3, A3 = 36, 43, 50, 57; ev = []; tk = lambda s: int(round(s * 960))          # 480 ticks a beat at 120 beats a minute
add = lambda t, m: ev.append((tk(t), m)); cc = lambda t, ch, c, v: add(t, mido.Message('control_change', channel=ch, control=c, value=int(v)))
CH = {C2: 0, G2: 1, D3: 2, A3: 3}
for ch in range(5):
    add(0, mido.Message('program_change', channel=ch, program=42 if ch < 4 else 43))
    for c, v in ((101, 0), (100, 0), (6, 12), (38, 0), (7, 100), (91, 70), (11, 100)): cc(0, ch, c, v)             # bends reach twelve semitones
add(0, mido.Message('program_change', channel=5, program=45)); cc(0, 5, 7, 110); cc(0, 5, 91, 60)
def hold(p, a, b, v=84):
    for x in np.arange(a, b, 7.5): e = min(x + 7.48, b); add(x, mido.Message('note_on', channel=CH[p], note=p, velocity=v)); add(e, mido.Message('note_off', channel=CH[p], note=p, velocity=0))          # a new bow every 7.5 s
    if p == C2: add(a, mido.Message('note_on', channel=4, note=p, velocity=v - 6)); add(b, mido.Message('note_off', channel=4, note=p, velocity=0))
def ramp(ch, c, a, b, v0, v1):
    for k in range(41): cc(a + (b - a) * k / 40, ch, c, v0 + (v1 - v0) * k / 40)
def bend(ch, a, b, s0, s1):
    for k in range(61): add(a + (b - a) * k / 60, mido.Message('pitchwheel', channel=ch, pitch=int(np.clip((s0 + (s1 - s0) * (k / 60) ** 1.4) / 12 * 8191, -8191, 8191))))
def pizz(t, p, v=96): add(t, mido.Message('note_on', channel=5, note=p, velocity=v)); add(t + 1.2, mido.Message('note_off', channel=5, note=p, velocity=0))
hold(C2, 0, 1.60); pizz(1.60, C2, 120)                                                                             # the bottom string goes
for p, up in ((G2, 1), (D3, 3), (A3, 7)): hold(p, 0, 10.45); bend(CH[p], 1.8, 10.4, 0, up); ramp(CH[p], 11, 4.0, 10.4, 100, 22)       # the other three slide apart and thin out
for p in CH:
    if p != C2: bend(CH[p], 10.46, 10.5, 0, 0); cc(10.5, CH[p], 11, 100)
    hold(p, 10.6, 14.75)                                                                                         # the real one: all four
cc(14.9, 2, 11, 80); hold(D3, 15.0, 30.85, 70)                                                                    # one quiet string under the page
for ch in (0, 4): cc(30.80, ch, 11, 8); ramp(ch, 11, 30.85, 31.6, 8, 104)
hold(C2, 30.85, 39.2); ramp(2, 11, 30.85, 31.6, 80, 100)
for p in (G2, D3, A3): hold(p, 30.9 if p == D3 else 31.2, 39.2)                                                   # the halo brings the bottom back
for ch in (0, 4): cc(39.25, ch, 11, 72)
hold(C2, 39.3, 56.6, 74); bend(0, 52.6, 54.2, 0, -2); bend(4, 52.6, 54.2, 0, -2); bend(0, 55.6, 56.5, -2, 0); bend(4, 55.6, 56.5, -2, 0)       # the last idea: perhaps the string itself is tuned wrong
for t, p in ((45.7, 62), (47.55, 64), (49.1, 57)): pizz(t, p)
for ch in (0, 1, 2, 3, 4): cc(56.55, ch, 11, 100)
for p in CH: hold(p, 56.6, 60.2)
mid = mido.MidiFile(ticks_per_beat=480); T = mido.MidiTrack(); mid.tracks.append(T); last = 0
for t, m in sorted(ev, key=lambda e: e[0]): T.append(m.copy(time=t - last)); last = t
d = tempfile.mkdtemp(); mid.save(d + '/d.mid'); subprocess.run(['fluidsynth', '-ni', '-g', '0.5', '-F', d + '/d.wav', '-r', '48000', '/usr/share/sounds/sf2/FluidR3_GM.sf2', d + '/d.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
a, sr = sf.read(d + '/d.wav'); a = a[:60 * sr]; t = np.arange(len(a)) / sr
g = np.random.default_rng(6)                                                                                     # a soft wooden tick for every five billion suns the thumb passes
for v in range(20, 100, 5): t0 = 22.3 + 2.2 * (v - 19) / 76; k = (t >= t0) & (t < t0 + .05); u = t[k] - t0; a[k] += (.05 * np.exp(-u / .007) * (np.sin(2 * np.pi * 1150 * u) + .5 * g.normal(0, 1, k.sum())))[:, None]
a *= .5 / np.abs(a).max(); sf.write(sys.argv[1], a, sr)
