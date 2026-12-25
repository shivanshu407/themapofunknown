#!/usr/bin/env python3
"""The whole sound of the film, made from the same cues as the picture. No music.

  ~/tts/bin/python sound.py cues.json voice/ mix.wav      cues.json is printed by cues.mjs, voice/ is made by videos/kit/say.py
Also writes the parts (voice, motor, ticks, hands, sea) beside the mix, and prints how loud each section is.
"""
import json, pathlib, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly

SR = 48000
Q = json.load(open(sys.argv[1])); VOICE = pathlib.Path(sys.argv[2]); OUT = pathlib.Path(sys.argv[3])
N = int(Q['LENGTH'] * SR); T = np.arange(N) / SR; R = np.random.default_rng(7)
db = lambda d: 10 ** (d / 20)
bus = {k: np.zeros((N, 2)) for k in ('voice', 'motor', 'ticks', 'hands', 'sea')}


def band(lo, hi, n=N, soft=0.35):
    """Noise between two frequencies, rms 1. It is circular, so the end of the film runs into its beginning."""
    F = np.fft.rfft(R.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR) + 1e-9
    g = 1 / (1 + (lo / f) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft)); x = np.fft.irfft(F * np.sqrt(g), n); return x / x.std()


def put(name, t, x, level=0.0, pan=0.0):
    """Adds a mono sound at time t. pan goes from -1 to 1."""
    i = int(round(t * SR)); x = x[:max(0, N - i)] * db(level); a = (pan + 1) * np.pi / 4
    bus[name][i:i + len(x), 0] += x * np.cos(a) * 1.4142; bus[name][i:i + len(x), 1] += x * np.sin(a) * 1.4142


def modes(length, parts):
    """A struck thing: (frequency, level, decay to a third in seconds) for each way it can ring."""
    t = np.arange(int(length * SR)) / SR; return sum(a * np.sin(2 * np.pi * f * t + 0.3 * i) * np.exp(-t / d) for i, (f, a, d) in enumerate(parts))


def fade(x, a=0.0005, b=0.01):
    x = x.copy(); n, m = int(a * SR), int(b * SR)
    if n: x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m); return x


def room(x, size=0.16, level=-19):
    """A small room: a handful of near walls and a short soft tail."""
    n = int(size * 2.2 * SR); t = np.arange(n) / SR; h = R.standard_normal(n) * np.exp(-t / (size / 3)); h[:int(0.004 * SR)] = 0
    H = np.fft.rfft(h) / (1 + (np.fft.rfftfreq(n, 1 / SR) / 3800) ** 2); h = np.fft.irfft(H, n); h /= np.sqrt((h ** 2).sum())
    m = len(x) + n; y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m) * db(level); y[:len(x)] += x; return fade(y, 0)


# ---------------------------------------------------------------- voice
for name, at in Q['VOICE'].items():
    s, sr = sf.read(VOICE / f'{name}.wav'); s = resample_poly(s, SR, sr); f = np.fft.rfftfreq(len(s), 1 / SR)
    s = np.fft.irfft(np.fft.rfft(s) * (1 / (1 + (75 / (f + 1e-9)) ** 4)) * (1 + 0.3 * np.exp(-((f - 3200) / 1500) ** 2)), len(s))
    # held together a little (2.5 to 1 above -21 dB) and rounded at the top, so that the clack is louder than any word
    e = np.sqrt(np.convolve(s ** 2, np.ones(480) / 480, 'same')); s *= db(-18.5) / np.sqrt((s[e > 0.02] ** 2).mean()); e = 20 * np.log10(np.sqrt(np.convolve(s ** 2, np.hanning(720) / np.hanning(720).sum(), 'same')) + 1e-6)
    s *= db(np.convolve(-0.6 * np.maximum(0, e + 21), np.hanning(960) / np.hanning(960).sum(), 'same')); loud = e > -36; s *= db(-18.5) / np.sqrt((s[loud] ** 2).mean())
    s = np.where(np.abs(s) > 0.3, np.sign(s) * (0.3 + 0.13 * np.tanh((np.abs(s) - 0.3) / 0.13)), s); put('voice', at, fade(s, 0.004, 0.012))

# ---------------------------------------------------------------- motor and paper: everything follows the speed of the strip
speed = np.interp(T, np.arange(len(Q['speeds'])) * 0.01, Q['speeds']); speed[(T >= Q['STOP']) & (T < Q['KNOCK'])] = 0; speed[T > 72.9] = 200
run = np.minimum(1, speed / 200) ** 0.7; k = int(0.03 * SR); run = np.convolve(np.pad(run, (k // 2, k - k // 2 - 1), mode='edge'), np.hanning(k) / np.hanning(k).sum(), 'valid')
pitch = 100 * (np.maximum(speed, 60) / 200) ** 0.166; phase = np.cumsum(pitch) / SR; phase *= round(phase[-1]) / phase[-1]
flutter = 1 + 0.16 * np.sin(2 * np.pi * 12 * T) + 0.05 * np.sin(2 * np.pi * 24 * T + 1)
hum = sum(a * np.sin(2 * np.pi * n * phase + p) for n, a, p in [(1, 0.8, 0), (2, 0.7, 1), (3, 0.55, 2.2), (4, 0.26, 0.7), (5, 0.18, 3), (7, 0.07, 1.9)]) * flutter
teeth = np.maximum(0, np.sin(2 * np.pi * 24 * T)) ** 14 * band(700, 1900)      # the gears, barely
hiss = [band(2000, 6000) for _ in 'lr']; rush = [band(900, 5200) for _ in 'lr']; fast = np.clip((speed - 260) / 3600, 0, 1) ** 0.75
shade = np.interp(T, [0, 17, 17.6, 25.4, 26, 38.6, 43.5, 44.8, 56.2, 76], np.array([0, 0, -2, -2, 0, 0, 1.6, 1.6, 0.5, 0])); shade = 10 ** (shade / 20)
for c in (0, 1): bus['motor'][:, c] = 0.89 * shade * run * (0.0265 * hum + 0.012 * teeth + 0.0145 * hiss[c] * (0.85 + 0.15 * flutter)) + 0.075 * fast * rush[c]
bus['motor'][(T >= Q['STOP'] + 0.04) & (T < Q['KNOCK'])] = 0                       # it cuts out, and there is nothing

# ---------------------------------------------------------------- ticks: one for each year line under the pen
for i, k in enumerate(Q['TICKS']):
    n = int(0.05 * SR); x = np.zeros(n); m = int(0.004 * SR); x[:m] = R.standard_normal(m) * np.hanning(2 * m)[m:]
    t = np.arange(n) / SR; ring = np.exp(-t / 0.0045) * np.sin(2 * np.pi * (2600 + 40 * R.standard_normal()) * t); y = np.convolve(x, ring)[:n]; y /= np.abs(y).max()
    y += 0.3 * modes(0.05, [(1240, 1, 0.006), (430, 0.8, 0.012)]); loud = k['t'] >= 20 and k['t'] < 50
    put('ticks', k['t'], room(fade(y, 0), 0.1, -20), -11.5 if loud else -14.5 if 50 < k['t'] < 70 else -17.5, -0.15)


# ---------------------------------------------------------------- the pens
def clack(up=1.0):
    n = int(0.45 * SR); x = modes(0.45, [(420 * up, 1, 0.034), (1085 * up, 0.5, 0.02), (1690 * up, 0.24, 0.012), (1900 * up, 0.42, 0.045), (2930 * up, 0.2, 0.03), (4310 * up, 0.1, 0.018), (165 * up, 0.55, 0.03)])
    x[:int(0.05 * SR)] += 0.9 * band(500, 7000, int(0.05 * SR)) * np.exp(-np.arange(int(0.05 * SR)) / SR / 0.0022); x = np.tanh(2.4 * x / np.abs(x).max()); return room(fade(x, 0), 0.2, -15)

put('hands', 0, clack(), -4.5)
for d, g in ((0.055, -17), (0.11, -24)): put('hands', d, clack(1.35)[:6000] * np.linspace(1, 0, 6000), g - 6)     # the pen rings to a stop
put('hands', Q['LONDON']['kick'], clack(1.26), -14, 0.35)
soft = lambda f, d, n=0.25: fade(modes(n, [(f, 1, d), (f * 2.3, 0.35, d * 0.5)]) + 0.35 * band(300, 2600, int(n * SR)) * np.exp(-np.arange(int(n * SR)) / SR / 0.007), 0.001)
for t, g, p in ((Q['LONDON']['down'], -33, 0.3), (Q['LONDON']['up'], -34, 0.35), (Q['LIFT'], -31, -0.1), (Q['RETURN'][1], -25, -0.4)): put('hands', t, soft(610, 0.012), g, p)
for t, g in [(Q['LONDON']['stamp'], -20)] + [(a, -21) for a, _ in Q['END_STAMP']]: put('hands', t, room(soft(128, 0.03), 0.1), g, 0.1)                      # rubber on paper


# ---------------------------------------------------------------- pencil: noise shaped by how fast the point moves
def slot(a, b, curve, sound, level, pan=0.0):
    """Lays the part of a long noise between a and b, shaped by curve(time)."""
    i, j = int(a * SR), min(N, int(b * SR)); t = T[i:j]; put('hands', a, sound[i:j] * curve(t), level, pan)

low, high, grit = band(1500, 2600), band(2500, 4200), np.abs(band(90, 700))
for s in Q['strokes']:
    tag = s.get('tag')
    p = np.array(s['pts']); d = np.hypot(np.diff(p[:, 0]), np.diff(p[:, 1])); dt = np.maximum(np.diff(p[:, 2]), 1e-4); v = d / dt; mid = (p[:-1, 2] + p[1:, 2]) / 2; a, b = s['a'], s['b'] + 0.012
    if len(mid) < 2: continue
    pan = float(np.clip((p[:, 0].mean() - 540) / 900, -0.6, 0.6)) if tag != 'pole' else 0.12; gate = lambda t, a=a, b=b: np.clip((t - a) / 0.006, 0, 1) * np.clip((b - t) / 0.01, 0, 1)
    if tag in ('saw', 'sawback'):                                                       # two strokes of a saw through steel
        way = 1 if tag == 'saw' else 0.84; l = np.interp(T, mid, v / v.max()) ** 0.6; cut = np.maximum(0, np.sin(2 * np.pi * np.cumsum(105 * way * (0.45 + 0.75 * l)) / SR)) ** 1.5
        slot(a, b, lambda t: gate(t) * np.interp(t, mid, v / v.max()) ** 0.55 * cut[int(a * SR):int(a * SR) + len(t)], low * 0.9 + 0.8 * band(700 * way, 1500 * way), -28.5, pan); continue
    if tag == 'dash':
        put('hands', a, soft(1450 + 90 * R.standard_normal(), 0.004, 0.03), -27, 0.05); slot(a, b, lambda t: gate(t), low, -33, 0.05); continue
    level = {'wire': -42, 'bracket': -37, 'star': -32}.get(tag, -36)
    slot(a, b, lambda t: gate(t) * np.clip(np.interp(t, mid, v) / 700, 0, 1.9) ** 0.65, (low + 0.8 * high) * (0.55 + 0.45 * grit), level, pan)

# the lone pole passes through the loop: one soft, glassy tick
put('hands', 13.46, room(fade(modes(0.4, [(1900, 1, 0.05), (2870, 0.4, 0.035), (5150, 0.12, 0.02)]), 0.002), 0.14, -14), -29, 0.12)

# ---------------------------------------------------------------- one point, forty lines, a knock
t = np.arange(int(0.12 * SR)) / SR; wet = np.sin(2 * np.pi * np.cumsum(190 + 260 * np.exp(-t / 0.012)) / SR) * np.exp(-t / 0.02) + 0.25 * band(400, 1800, len(t)) * np.exp(-t / 0.006)
put('hands', Q['TAP'], room(fade(wet, 0.0008), 0.09, -18), -13, 0.15)
swish = band(600, 3000); star = Q['STAR']; n = Q['RULE']['lines']
bump = lambda a, b: (lambda t: np.sin(np.pi * np.clip((t - a) / (b - a), 0, 1)) ** 2)
slot(48.2, 48.75, bump(48.2, 48.75), swish, -43, 0.5)                                       # the arm swings off
slot(Q['RULE']['in'], Q['RULE']['in'] + 0.24, bump(Q['RULE']['in'], Q['RULE']['in'] + 0.24), swish, -28, -0.3); put('hands', Q['RULE']['in'] + 0.2, fade(modes(0.3, [(1320, 1, 0.03), (3170, 0.5, 0.05), (5480, 0.25, 0.03)]), 0.001), -36, 0.1)
for i in range(n - 1): a, b = star[i]['t'] + star[i]['len'], star[i + 1]['t']; slot(a, b, bump(a, b), swish, -31, 0.1)
slot(Q['RULE']['out'], Q['RULE']['out'] + 0.36, bump(Q['RULE']['out'], Q['RULE']['out'] + 0.36), swish, -28, -0.5)
thud = lambda g: fade(modes(0.3, [(95, 1, 0.042), (188, 0.6, 0.03), (317, 0.34, 0.018), (540, 0.16, 0.01)]) + 0.22 * band(200, 1500, int(0.3 * SR)) * np.exp(-np.arange(int(0.3 * SR)) / SR / 0.004), 0.0006) * g
put('hands', Q['KNOCK'], thud(1), -12.5); put('hands', Q['KNOCK2'], thud(0.7), -12.5)

# ---------------------------------------------------------------- the strip: tape crackles, the paper stops, a page is flicked, the sea
for c in Q['joints']:
    m = int(0.34 * SR); x = np.zeros(m); at = (m * R.beta(2.2, 2.2, 95)).astype(int); x[at] = R.standard_normal(95) * R.uniform(0.2, 1, 95) ** 2; x = np.convolve(x, band(1800, 7500, 160) * np.exp(-np.arange(160) / 28))[:m]; put('hands', c - 0.17, fade(x / np.abs(x).max()), -21, R.uniform(-0.3, 0.3))
for t in (61.6, 66.0): put('hands', t - 0.01, room(soft(150, 0.02), 0.12), -24)
flick = band(450, 3800); slot(67.7, 68.56, lambda t: (np.sin(np.pi * np.clip((t - 67.7) / 0.86, 0, 1)) ** 1.6), flick, -31, 0.1); put('hands', 68.47, soft(240, 0.012), -32)
swell = lambda p: 0.72 + 0.28 * np.sin(2 * np.pi * T / 5.3 + p); there = np.interp(T, [65.6, 66.7, 71.9, 72.5], [0, 1, 1, 0]) ** 2
for c in (0, 1): bus['sea'][:, c] = there * (0.016 * band(70, 420) * swell(1 + c) + 0.0048 * band(500, 2200) * swell(2.2 + c))

# the air of a room, under the voice while the motor rests
air = np.interp(T, [45.6, 46.4, 56.1, 56.3, 61.5, 61.8, 65.3, 65.6], [0, 1, 1, 0, 0, 1, 1, 0])
for c in (0, 1): bus['sea'][:, c] += 0.0015 * air * band(90, 900)

# the only silence is truly silent
still = np.ones(N); a, b = int(44.9 * SR), int(45.6 * SR); still[a:b] = 0; m = int(0.01 * SR); still[a - m:a] = np.linspace(1, 0, m)
mix = sum(bus.values()) * still[:, None]; peak = np.abs(mix).max(); mix *= 0.7
sf.write(OUT, mix, SR, subtype='PCM_24')
for k, v in bus.items(): sf.write(OUT.with_name(f'part-{k}.wav'), v, SR, subtype='PCM_16')

rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12); print(f'peak {peak:.2f}, then 3 dB down')
bed = mix * 0 + sum(bus[k] for k in bus if k != 'voice')
print('  from     to    mix  voice    bed  motor  ticks  hands    sea')
for a, b in [(0, .25), (.6, 2.57), (2.6, 4.1), (7, 10.4), (10.6, 17), (17.4, 21.9), (22.3, 25.3), (25.7, 29.8), (30.2, 36.1), (37, 38.4), (38.6, 44.85), (44.9, 45.6), (45.6, 51.4), (51.7, 56.1), (56.2, 56.5), (57, 60), (60.9, 61.6), (61.7, 65.2), (65.4, 66), (66.1, 67.7), (67.7, 68.5), (68.5, 71.1), (71.2, 72.2), (72.2, 72.9), (72.9, 76)]:
    i, j = int(a * SR), int(b * SR); print(f'{a:6.2f} {b:6.2f} ' + ' '.join(f'{max(-120, rms(x[i:j])):6.1f}' for x in (mix, bus['voice'], bed, bus['motor'], bus['ticks'], bus['hands'], bus['sea'])))
