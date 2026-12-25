#!/usr/bin/env python3
"""The whole sound of film 01, from cues.json and the spoken lines. Writes $FILM_TMP/mix.wav, 48 kHz stereo, and prints levels.

Everything is mixed into a ring: 1,555 frames are 2,488,000 samples, noises are built to repeat after exactly that many,
and tails that run past the end come round to the start. So the last sample leads into the first one.
"""
import json, os, pathlib
import numpy as np, soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfiltfilt, resample_poly

HERE = pathlib.Path(__file__).parent; TMP = pathlib.Path(os.environ.get('FILM_TMP', '/tmp/films/01'))
cue = json.loads((HERE / 'cues.json').read_text()); SR = 48000; FPS = cue['fps']; N = cue['frames'] * SR // FPS; T = N / SR
t = np.arange(N) / SR; rand = np.random.default_rng(1989); freq = np.fft.rfftfreq(N, 1 / SR)
db = lambda x: 10 ** (x / 20); sec = lambda f: f / FPS
rms = lambda x: np.sqrt(np.mean(np.square(x)) + 1e-20); level = lambda x, d: x * db(d) / rms(x)

# ---------- tools ----------
def noise(shape):
    """A noise with this spectrum that repeats without a join after the length of the film."""
    return np.fft.irfft(np.fft.rfft(rand.standard_normal(N)) * shape(np.maximum(freq, 1)), N)
band = lambda lo, hi, n=2: lambda f: 1 / np.sqrt((1 + (lo / f) ** (2 * n)) * (1 + (f / hi) ** (2 * n)))
pink = lambda s: lambda f: s(f) / np.sqrt(f)
def wide(shape, d, together=0.45):
    """Stereo from two noises that share a part, so it is broad but not hollow."""
    m, l, r = noise(shape), noise(shape), noise(shape); k = np.sqrt(1 - together ** 2)
    return level(np.stack([together * m + k * l, together * m + k * r]), d)
def ring(x, h): return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(h, N), N)
def room(x, seconds, lo, hi, wet, pre=0.0):
    n = int(seconds * 1.4 * SR); out = []
    for ch in np.atleast_2d(x) if np.ndim(x) == 2 else [x, x]:
        h = rand.standard_normal(n) * np.exp(-6.9 * np.arange(n) / SR / seconds); h = sosfiltfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), h); h /= np.sqrt(np.sum(h ** 2))
        out.append(ch + wet * ring(ch, np.concatenate([np.zeros(int(pre * SR)), h])))
    return np.stack(out)
def put(bus, x, at, gain=1.0, pan=0.0):
    """Adds a short sound at a time in seconds. What runs past the end comes in at the start. pan -1 left, 1 right."""
    i = (int(round(at * SR)) + np.arange(len(x))) % N; a = (pan + 1) * np.pi / 4
    bus[0, i] += x * gain * np.cos(a) * 1.414; bus[1, i] += x * gain * np.sin(a) * 1.414
def line(points):
    """A level that moves through [seconds, value], with soft corners."""
    p = np.array(points); k = np.clip(np.searchsorted(p[:, 0], t, 'right') - 1, 0, len(p) - 2); u = np.clip((t - p[k, 0]) / (p[k + 1, 0] - p[k, 0]), 0, 1); return p[k, 1] + (p[k + 1, 1] - p[k, 1]) * u * u * (3 - 2 * u)
def fade(x, a=0.004, b=0.01): n, m = int(a * SR), int(b * SR); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x

# ---------- how open the ears are: 1 outside, 0 with the eyes shut. 40 ms down, a little slower up ----------
ears = np.ones(N)
for a, b in cue['shut']:
    a, b = sec(a), sec(b + 1); up = 0.22 if [round(a * 30), round(b * 30) - 1] == cue['nap'] else 0.09
    ears = np.minimum(ears, line([[0, 1], [a - 0.04, 1], [a, 0], [b, 0], [b + up, 1], [T, 1]]))
s0, s1 = map(sec, cue['slit']); slit = line([[0, 0], [s0 - 0.03, 0], [s0 + 0.09, 1], [s1, 1], [s1 + 0.25, 0], [T, 0]])

# ---------- the bed outside: wind in gusts, and the colony a long way off ----------
f = t * FPS; gust = np.zeros(N)
for c, a, w in cue['gusts']:
    d = (f - c + cue['frames'] / 2) % cue['frames'] - cue['frames'] / 2; gust += a / np.cosh(np.clip(d / w, -30, 30)) ** 2
slow = 0.5 + 0.25 * np.sin(2 * np.pi * 3 * t / T + 0.7) + 0.25 * np.sin(2 * np.pi * 5 * t / T + 2.1)     # periods of T/3 and T/5
wind = wide(pink(band(250, 900)), -30) * db(-3 + 4.5 * slow + 3.2 * gust)
wind += wide(pink(band(90, 260)), -36) * db(-2 + 4 * gust)
for i, fc in enumerate([430, 540, 680, 850, 1070]):                                                       # the howl climbs as the wind rises
    voice_of_wind = np.exp(-((np.log2(fc / (470 * 2 ** (0.55 * slow + 0.5 * np.minimum(gust, 1.5))))) / 0.24) ** 2)
    wind += wide(lambda q, c=fc: np.exp(-((q - c) / (c * 0.06)) ** 2), -39, 0.7) * voice_of_wind * db(5 * gust - 2)
snow = wide(lambda q: band(2500, 7500, 1)(q), -52) * db(9 * gust)                                          # dry snow hissing past
colony = np.zeros((2, N))
def rasp(p):
    n = int(0.18 * SR); u = np.arange(n) / SR; g = np.cumsum((420 - 60 * u / 0.18) * p) / SR; s = 2 * (g % 1) - 1; s *= 0.6 + 0.4 * np.sin(2 * np.pi * 38 * u)
    s = sosfiltfilt(butter(1, [900, 2300], 'band', fs=SR, output='sos'), s); return s * np.sin(np.pi * u / 0.18) ** 0.7
starts = [0.35, 2.55, 4.3, 5.7, 7.2, 13.3, 15.6, 17.3, 24.9, 50.95]                                        # ten birds, four calls each: forty rasps
for s in starts:
    p, where, loud = rand.uniform(0.82, 1.22), rand.uniform(-0.2, 0.8), rand.uniform(0.6, 1)
    for k in range(4): put(colony, rasp(p * (1 + 0.03 * k)), s + k * rand.uniform(0.23, 0.27), loud * (0.6 + 0.2 * k), where)
colony = room(colony, 2.4, 300, 2400, 2.2, 0.03)
colony *= db(-38) / rms(colony[:, int(4.3 * SR):int(5.6 * SR)])
from_47 = 47.0; opens = sec(1545)
there = line([[0, 1], [sec(799), 1], [sec(801), 0], [from_47, 0], [sec(1532), 0.6], [sec(1537), 0.6], [opens, 1], [T, 1]])
outside = (wind + snow) * there + colony * line([[0, 1], [sec(799), 1], [sec(801), 0], [opens - 0.02, 0], [opens + 0.1, 1], [T, 1]])
dull = np.stack([np.fft.irfft(np.fft.rfft(c) * band(1, 180, 3)(np.maximum(freq, 1)), N) for c in outside])  # the same bed with everything over 180 Hz gone
open_part = ears * (1 - 0.74 * slit)
nap0, nap1 = map(sec, cue['nap']); asleep = line([[0, 0], [nap0, 0], [nap0 + 0.5, 1], [nap1, 1], [nap1 + 0.1, 0], [T, 0]])
outside = outside * open_part + dull * (1 - open_part) * (0.9 - 0.6 * asleep)
fast = [b for a, b in cue['shut'] if b - a == 1]                                                           # one wingbeat of wind as each fast blink opens
wings = np.zeros((2, N))
for k, b in enumerate(fast):
    n = int(0.42 * SR); u = np.arange(n) / SR; w = sosfiltfilt(butter(2, [140, 620], 'band', fs=SR, output='sos'), rand.standard_normal(n)); w /= rms(w)
    put(wings, fade(w * (np.exp(-((u - 0.09) / 0.042) ** 2) + 0.55 * np.exp(-((u - 0.25) / 0.06) ** 2))), sec(b + 1) - 0.05, db(-23), [-0.5, 0.4, 0.5][k])

# ---------- inside: the hum of shut eyes, and breath ----------
hum = level(np.sin(2 * np.pi * 55 * t) + 0.55 * np.sin(2 * np.pi * 82.5 * t + 1), -32) * (1 + 0.12 * np.sin(2 * np.pi * 0.4 * t))
site = line([[0, 0], [sec(800), 0], [sec(806), 1], [sec(1537), 1], [sec(1538), 0], [T, 0]])
hum = np.stack([hum, hum]) * np.maximum((1 - ears) * (1 - 0.6 * site), 0.62 * slit)
air = noise(lambda q: band(220, 780, 1)(q)); air /= rms(air); chest = noise(lambda q: band(90, 240, 2)(q)); chest /= rms(chest)
breath = np.zeros(N)
def breathe(at, long, d, out=True):
    """One breath. Out is lower and falls away, in is thinner and rises."""
    u = (t - at) / long; on = (u > 0) & (u < 1); u = u[on]; e = np.sin(np.pi * u ** 0.55) ** 1.6 if out else np.sin(np.pi * u ** 1.5) ** 1.8
    breath[on] += e * db(d) * (0.75 * air[on] + 0.65 * chest[on] if out else 0.9 * air[on] + 0.1 * chest[on])
at = 4.1
for long in [0.62, 0.72, 0.86, 1.02]: breathe(at, long * 0.8, -37, False); breathe(at + long * 0.85, long, -35); at += long * 2.02   # slower and slower
breathe(8.85, 3.75, -33)
for a in [18.5, 19.9, 21.2, 22.9]: breathe(a, 0.5, -42, False); breathe(a + 0.52, 0.62, -40)
breathe(24.62, 0.35, -40, False); breathe(25.15, 1.5, -31)
# ---------- four wet footsteps in the dark, each nearer and lower ----------
steps = np.zeros((2, N))
for k, s in enumerate(cue['steps']):
    n = int(0.09 * SR); u = np.arange(n) / SR; fc = 1100 * (500 / 1100) ** (k / 3); d = db(-28 + 4 * k)
    slap = sosfiltfilt(butter(2, [fc * 0.72, fc * 1.35], 'band', fs=SR, output='sos'), rand.standard_normal(n)); slap *= np.exp(-u / 0.022) / rms(slap)
    suck = np.sin(2 * np.pi * np.cumsum(fc * (0.55 + 0.5 * u / 0.09)) / SR) * np.exp(-((u - 0.05) / 0.014) ** 2) * 0.5                 # the foot coming unstuck
    m = int(0.2 * SR); w = np.arange(m) / SR; weight = np.sin(2 * np.pi * np.cumsum(46 + 40 * np.exp(-w / 0.03)) / SR) * np.exp(-w / 0.055) * (0.7 + 0.35 * k)
    crisp = np.zeros(n); crisp[(rand.random(26) ** 1.6 * n * 0.9).astype(int)] = rand.uniform(-1, 1, 26); crisp = sosfiltfilt(butter(1, [900, 3800], 'band', fs=SR, output='sos'), crisp); crisp *= 0.55 / (np.abs(crisp).max() + 1e-9)
    side = [-0.55, 0.3, -0.25, 0.05][k]
    put(steps, fade(slap + crisp * np.exp(-u / 0.05), 0.002), s, d, side); put(steps, fade(suck, 0.002), s + 0.085, d * 0.8, side); put(steps, fade(weight, 0.003, 0.03), s, d * 0.75, side * 0.4)
steps = room(steps, 0.35, 200, 2200, 0.25, 0.008)
# ---------- ten lamps going out ----------
ticks = np.zeros((2, N)); L = cue['lamps']
for k in range(L['count']):
    n = int(0.5 * SR); u = np.arange(n) / SR; p = 1180 * 2 ** (-k * 1.55 / 12)
    s = sum(g * np.sin(2 * np.pi * p * r * u + k) * np.exp(-u / d) for r, g, d in [(1, 1, 0.075), (2.76, 0.32, 0.03), (5.4, 0.12, 0.012), (0.5, 0.35, 0.05)])
    put(ticks, fade(s, 0.0015, 0.05), sec(L['out'] + k * L['outEvery']), db(-27), -0.6 + 1.2 * k / 9)
ticks = room(ticks, 0.7, 300, 3500, 0.3, 0.01)
# ---------- under water: the site's own hush and its own ping ----------
under = line([[0, 0], [sec(803), 0], [sec(812), 1], [sec(1242), 1], [sec(1250), 0], [T, 0]])
hush = wide(lambda q: band(40, 330, 1)(q) / q ** 0.6, -36) * under
hush += level(np.sin(2 * np.pi * 47 * t) + 0.7 * np.sin(2 * np.pi * 70.5 * t), -41) * under
pings = np.zeros((2, N))
for s, k in cue['pings']:
    n = int(2 * SR); u = np.arange(n) / SR; a, b = 880 - 520 * k, 860 - 520 * k; ph = 2 * np.pi * np.cumsum(a * (b / a) ** np.minimum(u / 1.6, 1)) / SR
    e = np.where(u < 0.015, 1e-4 * (0.16 / 1e-4) ** np.minimum(u / 0.015, 1), 0.16 * (1e-4 / 0.16) ** np.minimum((u - 0.015) / 1.885, 1)); s0 = fade(np.sin(ph) * e, 0.001, 0.05)
    for j in range(6): put(pings, s0, s + 0.33 * j, 0.32 ** j * db(-3.5), [0, -0.5, 0.5, -0.4, 0.4, 0][j])
pings = room(pings, 1.6, 200, 1500, 0.22, 0.02)
# ---------- over the map: the sea, very low, and nothing else ----------
sea = wide(pink(band(70, 420, 1)), -39, 0.2) * (0.78 + 0.22 * np.sin(2 * np.pi * t / 5.4 + 1.2)) * line([[0, 0], [sec(1246), 0], [sec(1262), 1], [sec(1500), 1], [sec(1537), 0], [T, 0]])

# ---------- the voice ----------
voice = np.zeros(N)
for v, at in cue['voice'].items():
    s, sr = sf.read(TMP / 'voice' / f'{v}.wav'); s = resample_poly(s, SR, sr); s = sosfiltfilt(butter(2, 78, 'high', fs=SR, output='sos'), np.concatenate([s, np.zeros(2400)]))
    e = np.sqrt(np.convolve(s ** 2, np.ones(960) / 960, 'same')); on = np.flatnonzero(e > 0.004); end = min(len(s), on[-1] + int(0.06 * SR)); s = fade(s[:end], 0.004, 0.05)   # the model leaves a faint rumble after each line
    speaking = e[:end] > 0.02; s *= db(-19) / rms(s[speaking]); i = int(at * SR); voice[i:i + len(s)] += s
    print(f'  {v:>4} {at:6.2f} to {at + end / SR:6.2f} s')
peak = maximum_filter1d(np.abs(voice), int(0.004 * SR)); hold = uniform_filter1d(np.minimum(1, db(-7) / np.maximum(peak, 1e-9)), int(0.004 * SR)); voice *= hold   # hard consonants held to -7 dBFS
quiet = np.sqrt(np.fft.irfft(np.fft.rfft(voice ** 2) * np.exp(-(freq * 0.35) ** 2), N).clip(0)); duck = 1 - 0.4 * np.clip(quiet / 0.05, 0, 1)

beds = {'outside': outside, 'wings': wings, 'hum': hum, 'breath': np.stack([breath, breath]), 'steps': steps, 'ticks': ticks, 'hush': hush, 'pings': pings, 'sea': sea}
bed = sum(beds.values()); mix = bed * duck + voice
assert mix.shape == (2, N)
sf.write(TMP / 'mix.wav', mix.T, SR, subtype='FLOAT'); sf.write(TMP / 'voice.wav', voice, SR, subtype='FLOAT'); sf.write(TMP / 'bed.wav', (bed * duck).T, SR, subtype='FLOAT')

# ---------- numbers, since nobody can listen here ----------
d = lambda x: 20 * np.log10(rms(x))
print(f'{N} samples, {T:.4f} s, peak {20 * np.log10(np.abs(mix).max()):.1f} dBFS, join: last {mix[0, -1]:+.5f} first {mix[0, 0]:+.5f}, usual step {np.abs(np.diff(mix[0])).mean():.5f}')
print(f"{'shot':>5} {'from':>6} {'to':>6}  voice    bed   over  " + ' '.join(f'{k:>8}' for k in beds))
for n, a, b in [(1, 0, 1.5), (2, 1.6, 3.9), (3, 4, 8.6), (4, 8.75, 12.6), (5, 13, 15.1), (6, 15.1, 18.1), (7, 18.2, 24.6), (8, 24.65, 26.6), (9, 26.7, 31), (10, 31, 36.2), (11, 36.2, 41.5), ('12a', 41.6, 45.1), ('12b', 45.1, 47), ('12c', 47, 51), (13, 51.5, T)]:
    i = slice(int(a * SR), int(b * SR)); on = np.abs(voice[i]) > 0; loud = quiet[i] > 0.03
    vb = (d(voice[i][loud]), d((bed * duck)[:, i][:, loud])) if loud.any() else (float('-inf'), d((bed * duck)[:, i]))
    print(f'{n:>5} {a:6.2f} {b:6.2f} {vb[0]:6.1f} {vb[1]:6.1f} {vb[0] - vb[1]:6.1f}  ' + ' '.join(f'{d(x[:, i]):8.1f}' for x in beds.values()))
