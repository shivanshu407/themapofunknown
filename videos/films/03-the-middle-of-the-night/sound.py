#!/usr/bin/env python3
"""The whole sound of "The Middle of the Night", from the same cues.json as the picture.   sound.py <scratch folder>
Reads <scratch>/voice/*.wav, writes <scratch>/mix.wav (48 kHz stereo) and <scratch>/stems/*.wav, and prints how loud each part is.
There is no music: a hull, water, height, the hush under water, one tone from orbit, one glass note, one ping.
Levels are K-weighted (the way loudness is measured), in dB under full scale, so a 41 Hz hum counts for as little as it is heard.
"""
import json, pathlib, sys
import numpy as np, soundfile as sf
from scipy.ndimage import maximum_filter1d
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt, sosfiltfilt

TMP, HERE, SR = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent, 48000
C = json.loads((HERE / 'cues.json').read_text()); N = int(C['length'] * SR); T = np.arange(N) / SR
R = np.random.default_rng(1995)
db = lambda v: 10 ** (v / 20)

# ------------------------------------------------------------------ tools
def noise(kind, n=N, ch=2):
    """white, pink or brown noise, the two sides different, rms 1"""
    f = np.fft.rfftfreq(n, 1 / SR); f[0] = f[1]; out = []
    for _ in range(ch):
        s = np.fft.rfft(R.standard_normal(n)) * {'white': 1, 'pink': f ** -.5, 'brown': 1 / np.maximum(f, 12)}[kind]; s[0] = 0; y = np.fft.irfft(s, n); out.append(y / y.std())
    return np.array(out)
def band(x, lo, hi, order=2):
    if lo: x = sosfilt(butter(order, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(order, hi, 'lp', fs=SR, output='sos'), x)
    return x
def curve(*pts, ease=True):
    """level through (time, value) points, eased between"""
    t, v = zip(*pts); i = np.clip(np.searchsorted(t, T, 'right') - 1, 0, len(t) - 2); t, v = np.array(t, float), np.array(v, float)
    k = np.clip((T - t[i]) / (t[i + 1] - t[i]), 0, 1); k = k * k * (3 - 2 * k) if ease else k
    return v[i] + (v[i + 1] - v[i]) * k
def moving(x, lo=None, hi=None, n=2048):
    """filters whose corners move: lo and hi are curves in Hz"""
    h, w = n // 4, np.hanning(n + 1)[:n]; f = np.fft.rfftfreq(n, 1 / SR); y = np.zeros((2, x.shape[1] + 2 * n)); p = np.pad(x, ((0, 0), (n, n)))
    for i in range(0, p.shape[1] - n, h):
        j = min(max(i - n // 2, 0), N - 1); g = np.ones_like(f)
        if hi is not None: g /= np.sqrt(1 + (f / hi[j]) ** 6)
        if lo is not None: g *= (f / lo[j]) ** 3 / np.sqrt(1 + (f / lo[j]) ** 6)
        y[:, i:i + n] += np.fft.irfft(np.fft.rfft(p[:, i:i + n] * w) * g, n) * w
    return y[:, n:n + x.shape[1]] / 1.5
def swell(lo, hi, deep):
    """slow uneven breathing, from 1 - deep to 1, a new wave every lo to hi seconds"""
    t, v = [0], [R.random()]
    while t[-1] < C['length'] + hi: t.append(t[-1] + R.uniform(lo, hi) / 2); v.append(R.uniform(.55, 1) if len(v) % 2 else R.uniform(0, .45))
    return 1 - deep + deep * curve(*zip(t, v))
def kweight(x):
    x = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x); return lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], x)
def loud(x, a, b):
    s = kweight(x)[:, int(a * SR):int(b * SR)]; return 10 * np.log10(np.mean(s ** 2) + 1e-20)
def at(x, level, a, b): return x * db(level - loud(x, a, b))
def ring(t0, parts, dur, attack=.004, pan=0.):
    """struck glass or metal: [(frequency or (from, to), level, decay in s to a thousandth)]"""
    n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for f, a, d in parts:
        f = f[1] + (f[0] - f[1]) * np.exp(-t * 2.2) if isinstance(f, tuple) else np.full(n, float(f)); y += a * np.sin(2 * np.pi * np.cumsum(f) / SR) * 10 ** (-3 * t / d)
    y *= 1 - np.exp(-t / (attack / 3)); y[-2400:] *= np.linspace(1, 0, 2400); out = np.zeros((2, N)); i = int(t0 * SR); m = min(n, N - i)
    out[0, i:i + m] = y[:m] * np.sqrt((1 - pan) / 2); out[1, i:i + m] = y[:m] * np.sqrt((1 + pan) / 2); return out
def room(x, seconds, wet, bright=4000):
    n = int(seconds * SR); h = noise('white', n) * 10 ** (-3 * np.arange(n) / n); h = band(h, 200, bright); h[:, :int(.008 * SR)] = 0; h /= np.sqrt((h ** 2).sum(1, keepdims=True))
    return x + wet * np.array([fftconvolve(x[c], h[c])[:N] for c in (0, 1)])

# ------------------------------------------------------------------ the voice
voice, VO = np.zeros((2, N)), -20
for k, t0 in C['voice'].items():
    s, sr = sf.read(TMP / 'voice' / f'{k}.wav'); s = resample_poly(s, 2, 1); assert sr == 24000
    s = sosfiltfilt(butter(2, 75, 'hp', fs=SR, output='sos'), s); env = np.sqrt(sosfiltfilt(butter(1, 9, 'lp', fs=SR, output='sos'), s ** 2).clip(1e-9)); s = s * np.minimum(1, (env / .05) ** -.35)  # evens out loud syllables a little
    top = maximum_filter1d(np.abs(s), int(.006 * SR)); s = s * sosfiltfilt(butter(1, 120, 'lp', fs=SR, output='sos'), np.minimum(1, .16 / np.maximum(top, 1e-6)))  # sharp breaths and p's come down before the limiter meets them
    n = int(.006 * SR); s[:n] *= np.linspace(0, 1, n); s[-n:] *= np.linspace(1, 0, n)
    act = kweight(s); act = act[np.abs(act) > .004]; s *= db(VO) / np.sqrt(np.mean(act ** 2)); i = int(t0 * SR); voice[:, i:i + len(s)] += s[:N - i]
voice = room(voice, .35, .045, 5000)
for a, b in (C['silence'], (74, 75)): voice[:, int(a * SR):int(b * SR)] = 0

# ------------------------------------------------------------------ the bed
e0, e1 = C['edge']; c0, c1 = C['climb']; SURF, STRAY, FLASH, OUT = C['surface'], C['stray'], C['flash'], C['out']
bed = {}

# hull: two low sines that beat, their softer overtones so a phone has something of it, brown noise, and the slow turn of the engine
turn = .5 + .5 * np.sin(2 * np.pi * 1.55 * T - .8) ** 3
h = sum(a * (np.sin(2 * np.pi * f * T) + np.sin(2 * np.pi * (f + .6) * T + 1)) for f, a in ((41, .5), (62, .42), (124, .10), (186, .035))) * np.ones((2, 1))
h = h * .5 + band(noise('brown'), 25, 140) * .5 + band(noise('pink'), 90, 420) * .22 * turn
h = moving(h, lo=curve((0, 20), (c0, 20), (18, 900), (75, 900)), n=4096)
bed['hull'] = at(h * curve((0, 1), (.5, 1), (1.1, .33), (10.5, .33), (18, 0), (75, 0)), -27, 0, .5)

# water: at the ship, coming back in the fall, and along no hull at the end
w = band(noise('pink'), 250, 1400) * swell(4, 7, .55) + .35 * band(noise('pink'), 1400, 4200) * swell(3, 5, .8) * .5
bed['water'] = at(w, -34, 2.5, 9) * curve((0, .25), (1.2, .25), (3, 1), (9.6, 1), (14.5, 0), (28.6, 0), (32.4, .95), (SURF, 1.1), (SURF + .4, 0), (64.5, 0), (65.6, .75), (66.9, .75), (67.5, 1.2), (68.3, 1), (73.1, 1), (73.98, 0), (75, 0))

# height: the hum turns into air on the way up; the same air falls on the way down
air = moving(noise('pink'), lo=curve((0, 300), (10, 300), (18, 2600), (27.4, 2600), (30, 900), (SURF, 260), (75, 260)), hi=curve((0, 900), (10, 900), (18, 6800), (27.4, 6800), (30, 3600), (SURF, 1500), (75, 1500)))
bed['air'] = at(air, -33, 11, 17) * swell(3, 6, .35) * curve((0, 0), (9.8, 0), (13.5, 1), (17, .62), (20, .34), (27.2, .30), (29, .8), (31.5, .8), (SURF, 1.05), (SURF + .28, 0), (75, 0))

# orbit: one soft tone, A5, as the scan line leaves the patch
a, b = C['orbitScan']; bed['tone'] = room(at(ring(a + (b - a) * .92, [(880, 1, 2.2), (880 * 2.0, .10, 1.2), (881.2, .5, 2.6)], 3, attack=.09, pan=.15), -33, 25.85, 26.6), 1.6, .5)

# through the surface: a soft low push, then everything is behind water
p = band(noise('brown'), 38, 210) * curve((0, 0), (SURF - .05, 0), (SURF + .03, 1), (SURF + .75, 0), (75, 0)); bed['plunge'] = at(p, -28, SURF, SURF + .4)

# the hush. It shuts when the stray point is dark, opens with the light, and closes as the lights go out
q0, q1, q2 = STRAY[0] + .42, STRAY[0] + .56, STRAY[2] + .40
cut = curve((0, 420), (FLASH[0], 260), (FLASH[1], 6000), (OUT[0], 6000), (OUT[0] + 1.2, 1400), (OUT[1], 240), (75, 200))
hush = moving(noise('pink'), hi=cut, n=1024); hush = band(hush, 60, None)
bed['hush'] = at(hush, -34, 34, 35) * swell(4, 7, .3) * curve((0, 0), (SURF, 0), (SURF + .4, 1.25), (q0, 1.25), (q1, 0), (37.0, 0), (38.4, .85), (FLASH[0], .85), (FLASH[1], .95), (OUT[0], .9), (OUT[1], .75), (49.6, .5), (C['silence'][0] - .02, 0), (75, 0))

# the glass note, G6, once
bed['glass'] = room(at(ring(STRAY[2] + .40, [(1568, 1, 1.6), (1568 * 2.76, .4, .9), (1568 * 5.4, .15, .4)], 2.2, pan=.25), -25, STRAY[2] + .40, STRAY[2] + .8), 1.2, .35, 6000)

# sand: thousands of small grains running together while the points gather
g = np.zeros((2, N)); g0, g1 = C['gather']; grain = band(noise('white', 4096), 1800, 7000)
for _ in range(5200):
    t0 = g0 + (g1 + .02 - g0) * R.random() ** .62; i, n = int(t0 * SR), int(R.uniform(.004, .016) * SR); j = R.integers(0, 4096 - n); pan = R.random(); g[:, i:i + n] += grain[:, j:j + n] * np.hanning(n) * R.random() ** 2 * np.array([[1 - pan], [pan]])
g = 2.2 * g.std() * np.tanh(g / (2.2 * g.std()))  # no grain stands out
g = g + .5 * band(noise('pink'), 900, 5000) * g.std() * curve((0, 0), (g0, 0), (g1, 1), (75, 1)); bed['sand'] = at(g * curve((0, 0), (g0, 0), (g1, 1), (FLASH[1], 0), (75, 0)), -33.5, 41, 42.2)

# the site: one ping with one echo, then its low sea; a breath of air for the page coming, the flick, and the page going
S = C['site']; o = ring(S, [((1250, 1190), 1, 1.8)], 2.6, attack=.012) + .2 * ring(S + .7, [((1235, 1185), 1, 1.8)], 2.6, attack=.03, pan=-.4); bed['ping'] = room(at(o, -25, S, S + .8), 2.2, .4, 2600)
low = band(noise('brown'), 45, 260) + .16 * band(noise('pink'), 260, 700); bed['site'] = at(low, -35, 55, 63) * swell(5, 8, .45) * curve((0, 0), (S, 0), (S + 1.2, 1.25), (54.2, 1), (C['drop'], 1), (65.6, 0), (75, 0))
def whoosh(a, b, top, level, f0, f1, f2):
    y = moving(noise('pink'), lo=curve((0, f0 * .5), (a, f0 * .5), (top, f1 * .5), (b, f2 * .5), (75, f2 * .5)), hi=curve((0, f0), (a, f0), (top, f1), (b, f2), (75, f2)), n=1024); return at(y * curve((0, 0), (a, 0), (top, 1), (b, 0), (75.01, 0)), level, top - .1, top + .1)
f0, f1 = C['flick']; bed['page'] = whoosh(C['page'], C['page'] + .8, C['page'] + .2, -35, 700, 2200, 600) + whoosh(f0, f1 + .12, f0 + .25, -33, 700, 3200, 900) + whoosh(C['drop'], C['drop'] + .55, C['drop'] + .25, -33, 2400, 900, 400)
# white spilling out of the light, and later running back
s0, s1 = C['spill']; d0, d1 = C['drain']; bed['spill'] = whoosh(s0 - .1, s1 + .7, s1 - .2, -31, 500, 2600, 1100) + whoosh(d0, d1 + .25, d1 - .5, -33, 2200, 900, 320)

mix = voice + sum(bed.values())
for a, b in (C['silence'], (74.0, 75.0)): mix[:, int(a * SR):int(b * SR)] = 0
n = int(.008 * SR); mix[:, :n] *= np.linspace(0, 1, n)
(TMP / 'stems').mkdir(exist_ok=True); sf.write(TMP / 'mix.wav', mix.T, SR, subtype='FLOAT'); total = sum(bed.values())
for k, v in {**bed, 'voice': voice, 'bed': total}.items(): sf.write(TMP / 'stems' / f'{k}.wav', v.T.astype('float32'), SR)

print(f'peak {20 * np.log10(np.abs(mix).max()):.1f} dBFS\nvoice against bed, K-weighted dB:')
secs = {r['id']: r['seconds'] for r in json.loads((TMP / 'voice/timings.json').read_text())}
for k, t0 in C['voice'].items(): v, b = loud(voice, t0, t0 + secs[k]), loud(total, t0, t0 + secs[k]); print(f'  {k:>4} {t0:5.1f}  voice {v:6.1f}  bed {b:6.1f}  {v - b:5.1f} over')
print('bed alone:'); 
for a, b, what in ((0, .5, 'engine, frame one'), (1.2, 2.4, 'engine after the edge'), (2.5, 9.6, 'shot 2'), (10, 13, 'climb'), (18, 21.8, 'high up'), (22.6, 25.6, 'orbit'), (28, 33.2, 'fall'), (33.7, 35.4, 'under water'), (35.8, 36.55, 'the stray is dark'), (36.6, 37.2, 'glass'), (38.5, 39.7, 'hush'), (41, 42.3, 'sand'), (42.7, 43.4, 'all alight'), (45, 46, 'closing'), (48, 50, 'one point'), (50.6, 51.49, 'silence'), (51.5, 52.3, 'ping'), (55, 63, 'page'), (64.5, 65.1, 'spill'), (69, 73, 'water, no hull'), (74, 75, 'silence')): print(f'  {a:5.1f} to {b:5.1f}  {loud(total, a, b):7.1f}  {what}')
