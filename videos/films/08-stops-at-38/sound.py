#!/usr/bin/env python3
"""The whole sound of "Stops at 38", from the same cues as the picture.   sound.py voice_folder mix.wav
Two falling tones, a tick a second, nothing at all from 38 to 41, a quiet sea, nothing again at the end. Writes the mix and prints its levels.
The loudness, the true zeros and the encoding are finish.py's work."""
import json, pathlib, sys
import numpy as np, soundfile as sf
from scipy.interpolate import PchipInterpolator
from scipy.signal import butter, resample_poly, sosfilt, sosfiltfilt

SR = 48000
here = pathlib.Path(__file__).parent; cues = json.loads((here / 'cues.json').read_text())
voice_dir, out = pathlib.Path(sys.argv[1]), sys.argv[2]
N, CUT, SEA = cues['length'] * SR, cues['cut'] * SR, cues['band_still'] * SR
t = np.arange(N) / SR; rnd = np.random.default_rng(38)
db = lambda x: 10 ** (np.asarray(x) / 20)
band = lambda x, lo, hi, order=2: sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)
low = lambda x, f, order=2: sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x, axis=0)
high = lambda x, f, order=2: sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)
unit = lambda x: x / np.sqrt(np.mean(x ** 2))
line = lambda pts, x=t: np.interp(x, *zip(*pts))                    # straight lines through (time, value); used for levels in dB
phase = lambda f: 2 * np.pi * np.cumsum(f) / SR
stereo = lambda x: np.repeat(x[:, None], 2, 1)
def brown(n): return unit(high(low(np.cumsum(rnd.standard_normal((n, 2)), 0) * 0.02, 2000), 25))

parts = {k: np.zeros((N, 2)) for k in ('voice', 'tick', 'far', 'ride', 'air', 'ping', 'sea')}
def put(name, x, at, gain=0.0):
    i = round(at * SR); x = stereo(x) if x.ndim == 1 else x; x = x[:max(0, N - i)]; parts[name][i:i + len(x)] += x * db(gain)

# ---------- voice: one even level, peaks held in, every line treated alone, so that v15 is v10 again, sample for sample ----------
def speak(name):
    x, sr = sf.read(voice_dir / f'{name}.wav'); x = resample_poly(x, SR // sr, 1); x = sosfiltfilt(butter(2, 65, 'high', fs=SR, output='sos'), x)
    loud = np.abs(x) > 0.02; x = x * db(-17) / np.sqrt(np.mean(x[loud] ** 2))
    env = np.sqrt(low(np.abs(x) ** 2, 60, 1).clip(0)); over = 20 * np.log10(np.maximum(env, 1e-6) / db(-17)).clip(0)
    x = x * db(-over * 0.5)                                         # 2 to 1 over the middle level
    x = x + 0.12 * high(x, 3500)                                    # a little edge, for small speakers
    top = db(-4.5); a = np.abs(x); x = np.where(a > top * 0.7, np.sign(x) * (top * 0.7 + top * 0.3 * np.tanh((a - top * 0.7) / (top * 0.3))), x)
    x[-600:] *= np.linspace(1, 0, 600); return x
said = {v: speak(v) for v in cues['voice'] if v != 'v15'}; said['v15'] = said['v10']
for v, at in cues['voice'].items(): put('voice', said[v], at)

talk = np.zeros(N)                                                  # where somebody speaks: the tones step back 7 dB, and come up again in the pauses
for v, at in cues['voice'].items(): talk[int((at - 0.05) * SR):int((at + len(said[v]) / SR - 0.12) * SR)] = 1
talk[int(37.5 * SR):CUT + SR] = 1                                    # the last word is soft: the tone waits for it, then rises into the cut
talk = sosfiltfilt(butter(1, 2.2, 'low', fs=SR, output='sos'), talk).clip(0, 1); duck = db(-7 * talk)[:, None]

# ---------- ticks: wood, dry, one on every whole second to 37 and none at 38 ----------
def tick(seed, bright=1.0):
    r = np.random.default_rng(seed); n = int(0.05 * SR); u = np.arange(n) / SR
    click = band(r.standard_normal(n) * np.exp(-u / 0.0016), 1300, 3000) * bright
    body = np.sin(2 * np.pi * 1930 * u) * np.exp(-u / 0.004) * 0.5 + np.sin(2 * np.pi * 820 * u) * np.exp(-u / 0.007) * 0.35
    x = click / np.abs(click).max() + body; x *= np.minimum(1, u / 0.0003) * np.minimum(1, (n / SR - u) / 0.01); return x / np.abs(x).max()
for s in range(1, 38): put('tick', tick(s % 2), s, line([(0, -17), (20.9, -17), (21, -15), (28, -15), (29, -13.5), (37, -13)], s))

# ---------- the far tone: follows the size of the far star, so it slows as the star does and never lands ----------
dt = 1 / 240; R = [640.0]
for i in range(int(40 / dt)):                                       # the same fall as FAR in film.js
    s = np.clip((i * dt - 6.2) / 2.8, 0, 1); s = s * s * (3 - 2 * s); R.append(R[-1] - dt * (6.4 * (1 - s) + s * (R[-1] - 150) / 3.2))
size = np.interp(t, np.arange(len(R)) * dt, R); f_far = 174 * (size / 640) ** 0.72
def tone(f, partials, seed, drift=0.0015):
    r = np.random.default_rng(seed); y = np.zeros((N, 2))
    for side in (0, 1):
        for k, (m, a) in enumerate(partials):
            wander = np.interp(t, np.arange(0, 62, 0.5), np.cumsum(r.standard_normal(124)) * 0.2 % 1 - 0.5)
            y[:, side] += a * np.sin(phase(f * m * (1 + drift * (side - 0.5) * (1 + 0.3 * k) + 0.0012 * wander)) + r.uniform(0, 1) * 0.6)
    return y
breath = 1 + 0.10 * np.sin(2 * np.pi * 0.21 * t + 1)
far = unit(tone(f_far, [(1, 1), (2, 0.55), (3, 0.24), (4.02, 0.12), (6.05, 0.05)], 1)) * breath[:, None]
parts['far'] = far * db(line([(0, -60), (0.02, -22), (0.3, -24), (4.0, -25), (6.4, -23.5), (9, -24), (12.6, -27), (16, -29), (18.5, -31), (20, -40), (25.5, -40), (28.3, -36), (30, -44), (38, -48)]))[:, None]

# ---------- the ride tone: close and full. Its fifth closes on it while the rings open, and it meets the far tone at 28.3 ----------
at = lambda s: f_far[int(s * SR)]
f_ride = np.exp(PchipInterpolator([0, 18.5, 22, 25.2, 28.3, 32, 35.4, 38, 60], np.log([111, 110, 99, 84, at(28.3), 50, 42.5, 41, 41]))(t))
fifth = 1 + 0.5 * (1 - np.clip((t - 25.2) / 3.0, 0, 1) ** 2 * (3 - 2 * np.clip((t - 25.2) / 3.0, 0, 1)))
root = tone(f_ride, [(1, 1), (2, 0.7), (3, 0.42), (4, 0.28), (5, 0.2), (6, 0.13), (7, 0.1), (8, 0.07), (10, 0.05), (12, 0.035)], 2, 0.0022)
above = tone(f_ride * fifth, [(1, 0.6), (2, 0.3), (3, 0.13), (4, 0.06)], 3, 0.0026)
dark, bright = low(root + above, 260), low(root + above, 1100)
opened = line([(0, 0.15), (24, 0.25), (28.3, 0.35), (35.4, 0.5), (38, 1)])[:, None]
ride = unit(dark * (1 - opened) + bright * opened)
parts['ride'] = ride * db(line([(0, -90), (18.55, -90), (18.9, -42), (20, -24), (21.2, -26), (25.2, -27), (28.3, -26), (31.5, -26.5), (35.3, -26), (37.0, -24.5), (37.82, -24.5), (37.92, -14), (37.996, -6), (60, -6)]))[:, None]

# ---------- air: brown noise behind the ride, and a breath of it where the picture sweeps ----------
air = brown(N); parts['air'] += air * db(line([(0, -90), (18.4, -90), (18.6, -50), (28, -42), (35.4, -35), (37.0, -31), (37.82, -30), (37.996, -12), (60, -12)]))[:, None]
for k in ('far', 'ride', 'air'): parts[k] *= duck; parts[k][CUT:] = 0   # these stop dead. Everything below may sound after the cut
def sweep(a, b, lo, hi, gain, peak=0.5):
    n = int((b - a) * SR); u = np.linspace(0, 1, n); x = np.random.default_rng(int(a * 100)).standard_normal((n, 2)); k = u[:, None]
    x = unit(band(x, lo, lo * 2.2)) * (1 - k) + unit(band(x, hi, hi * 2.2)) * k
    shape = np.where(u < peak, np.sin(np.pi / 2 * u / peak), np.cos(np.pi / 2 * (u - peak) / (1 - peak))) ** 2; put('air', x * shape[:, None], a, gain)
sweep(18.5, 20.1, 160, 420, -31, 0.6)                               # the star swells
sweep(25.2, 28.4, 700, 260, -37, 0.45)                              # the rings open
for a, b in cues['scrolls']: sweep(a, b + 0.12, 500, 260, -35, 0.45)
sweep(cues['lift'], cues['land'] + 0.05, 260, 600, -37, 0.35)       # the missing 22 seconds

# ---------- pings ----------
def ping(f, long, cut=None):
    n = int((cut or 2.6) * SR); u = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * m * u + p) * np.exp(-u / (long * d)) for m, a, d, p in [(1, 1, 1, 0), (2.003, 0.22, 0.5, 1), (2.76, 0.10, 0.28, 2), (5.4, 0.04, 0.08, 3)])
    x *= np.minimum(1, u / 0.004); end = int(0.004 * SR) if cut else int(0.4 * SR); x[-end:] *= np.linspace(1, 0, end); return x
def room(x):                                                        # a small room: a few early echoes
    y = np.zeros((len(x) + SR // 4, 2)); r = np.random.default_rng(5); y[:len(x)] += x[:, None]
    for k in range(9):
        for side in (0, 1): d = int((0.011 + 0.017 * k + r.uniform(0, 0.012)) * SR); y[d:d + len(x), side] += x * 0.28 * 0.72 ** k
    return y
for s in cues['signals']: put('ping', ping(1240, 0.35, 0.17), s, -24)   # sent, and cut short
for _, b in cues['scrolls']: put('ping', room(ping(880 - 520 * 0.43, 0.75)), b, -27)
n = int(0.62 * SR); u = np.arange(n) / SR; tc = 0.4                     # two black holes meeting, 60 to 250 Hz in 0.4 s, and the ring after
k0 = (250 / 60) ** (-8 / 3); f = np.where(u < tc, 60 * (1 - (1 - k0) * np.minimum(u, tc) / tc) ** (-3 / 8), 250)
p = phase(f); a = np.where(u < tc, 0.25 + 0.75 * (f / 250) ** 1.5, np.exp(-(u - tc) / 0.035)) * np.minimum(1, u / 0.06) * np.minimum(1, (n / SR - u) / 0.02)
put('ping', room((np.sin(p) + 0.35 * np.sin(2 * p) + 0.12 * np.sin(3 * p)) * a), cues['help'], -21)

# ---------- the sea ----------
m = N - SEA; u = np.arange(m) / SR; swell = 1 + 0.45 * np.sin(2 * np.pi * u / 6.1 - 1.6) + 0.2 * np.sin(2 * np.pi * u / 3.7)
deep = unit(low(brown(m), 300, 4)); surf = unit(band(rnd.standard_normal((m, 2)), 350, 1500, 1)) * (swell ** 1.5)[:, None]
sea = deep * db(-33) + surf * db(-43) + stereo(np.sin(2 * np.pi * 45 * u)) * db(-36)
end = cues['voice']['v15'] + len(said['v15']) / SR                      # it goes under the last words and is gone with them
sea *= line([(0, 0), (0.008, 0), (1.6, 1), (56.4 - 41, 1), (end - 0.12 - 41, 0), (19, 0)], u)[:, None] ** 1.6; parts['sea'][SEA:] = sea

mix = sum(parts.values()); mix[CUT:SEA] = 0                             # nothing of the fall is left after the cut
sf.write(out, mix, SR, subtype='FLOAT')

rms = lambda x: 10 * np.log10(np.mean(x ** 2) + 1e-20)
print('seconds       ' + ''.join(f'{k:>8}' for k in parts) + '     mix   voice over the rest')
for a, b in [(0, 0.3), (0.3, 3.8), (4.2, 5.9), (6.5, 12.1), (12.7, 17.5), (17.6, 18.5), (18.6, 20.2), (21.2, 23.9), (24.5, 28.2), (28.8, 31.2), (31.7, 34.7), (35.5, 37.5), (37.6, 37.9), (37.9, 38), (38, 41), (41.5, 43), (43.1, 46.3), (46.9, 49.3), (50, 52.2), (52.7, 52.95), (53, 55.8), (56.5, 58.8), (58.93, 60)]:
    w = slice(int(a * SR), int(b * SR)); rest = sum(parts[k][w] for k in parts if k != 'voice')
    print(f'{a:5.1f} to {b:4.1f} ' + ''.join(f'{rms(parts[k][w]):8.1f}' for k in parts) + f'{rms(mix[w]):8.1f}' + (f'{rms(parts["voice"][w]) - rms(rest):8.1f}' if rms(parts['voice'][w]) > -40 else ''))
print(f'peak {20 * np.log10(np.abs(mix).max()):.1f} dB')
