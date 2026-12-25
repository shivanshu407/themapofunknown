#!/usr/bin/env python3
"""The whole sound of film 05, made from the film's own cue list.   ~/tts/bin/python sound.py score.json mix.wav [--picture check.png]
Chalk, felt, paper, water: filtered noise and short wooden knocks. No samples, no music. 48 kHz stereo."""
import json, sys
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
from scipy.io import wavfile

SR = 48000
score = json.load(open(sys.argv[1])); LONG = score['long']; N = int(LONG * SR)
dry, wet = np.zeros((N + 3 * SR, 2)), np.zeros((N + 3 * SR, 2))   # wet goes through the small room
rng = np.random.default_rng(5)
n_ = lambda d: max(1, int(round(d * SR)))
def band(x, lo, hi, order=2):
    if lo and hi: s = butter(order, [lo, hi], 'band', fs=SR, output='sos')
    elif hi: s = butter(order, hi, 'low', fs=SR, output='sos')
    else: s = butter(order, lo, 'high', fs=SR, output='sos')
    return sosfilt(s, x)
def noise(d, lo=None, hi=None, order=2):
    pad = 600; x = rng.standard_normal(n_(d) + pad); return (band(x, lo, hi, order) if lo or hi else x)[pad:]
def fade(x, a=0.002, b=0.004):
    x = x.copy(); i, j = min(len(x) // 2, n_(a)), min(len(x) // 2, n_(b)); x[:i] *= np.linspace(0, 1, i) ** 1.5; x[-j:] *= np.linspace(1, 0, j) ** 1.5; return x
def put(x, t, g=1.0, x_=540, room=0.5):
    p = (np.clip(x_, 0, 1080) / 1080 - 0.5) * 0.7; a = (p + 1) * np.pi / 4; i = n_(t) if t > 0 else 0
    s = np.stack([np.cos(a) * x, np.sin(a) * x], 1) * g * 1.2; dry[i:i + len(s)] += s; wet[i:i + len(s)] += s * room
def slow(d, rate, lo=0.0, hi=1.0):
    """A wandering value, about `rate` turns a second."""
    k = max(4, int(d * rate) + 4); return np.interp(np.linspace(0, k - 1.001, n_(d)), np.arange(k), rng.uniform(lo, hi, k))

def pull(u):  # how far the chalk has got: the same curve as in film.js
    u = np.clip(u, 0, 1); return np.where(u < 0.12, u * u * 3.6, 0.05184 + 0.94816 * (1 - (1 - (u - 0.12) / 0.88) ** 1.9))

def judder(d, lo=40, hi=70):
    """A rough saw: the chalk catching and letting go."""
    f = slow(d, 14, lo, hi); ph = np.cumsum(f) / SR + rng.uniform(); saw = 1 - (ph % 1); return 0.30 + 0.70 * saw ** 1.6 * slow(d, 60, 0.6, 1)
def line(e):
    d = e['d']; t = np.arange(n_(d)) / SR; v = np.gradient(pull(t / d)); v /= v.max()
    if e.get('tick') or e.get('hard'): v = np.clip(1.15 * (1 - (t / d)) ** 0.7, 0, 1)
    speed = np.clip(e['len'] / d / 2600, 0.35, 1.6)
    x = noise(d, 1800, 6000) * judder(d, 40, 70) + 0.35 * noise(d, 5000, 9000) * judder(d, 60, 110) + 0.5 * noise(d, 260, 700) * judder(d, 40, 70)
    if e.get('scratch'): x = noise(d, 2300, 7200) * (0.25 + 0.75 * slow(d, 90, 0, 1) ** 2) * judder(d, 55, 95) * 1.25 + 0.4 * noise(d, 300, 800) * slow(d, 60, 0, 1)
    if e.get('hard'): x = x + 0.9 * noise(d, 900, 3000) * judder(d, 70, 120)
    x = fade(x * v ** 0.8, 0.004, 0.03)
    if e.get('squeak'):  # a thin one, for 60 ms, as the chalk bites
        m = n_(0.075); s = np.arange(m) / SR; f = 2900 * (1 + 0.035 * s / 0.075 + 0.004 * np.sin(2 * np.pi * 47 * s)); ph = 2 * np.pi * np.cumsum(f) / SR
        x[:m] += (0.42 * np.sin(ph) + 0.12 * np.sin(2.01 * ph)) * np.sin(np.pi * s / 0.075) ** 1.4 * (0.75 + 0.25 * slow(0.075, 200))
    put(x, e['t'], 0.175 * e['g'] * speed ** 0.4 * (0.72 if e.get('hard') else 1), e['x'])
    put(knock(3, 0.6), e['t'], e['g'] * 0.16, e['x'])  # the chalk is set down
def write(e):
    d = max(0.022, e['d']); t = np.arange(n_(d)) / SR
    x = noise(d, 1700, 5600) * judder(d, 60, 120) + 0.3 * noise(d, 280, 800); env = np.minimum(1, t / 0.004) * (1 - t / d) ** 0.6 * slow(d, 50, 0.6, 1)
    put(fade(x * env, 0.001, 0.006), e['t'], 0.088 * e['g'] ** 0.6 * np.clip(e['len'] / 60, 0.5, 1.4), e['x'])
    if e['len'] > 25 and rng.uniform() < 0.4: put(knock(rng.uniform(2, 14), 1.6), e['t'], 0.040 * rng.uniform(0.4, 1), e['x'])
def knock(semi=0, click=1.0, d=0.24):
    """A tap: 5 ms of noise, then wood."""
    t = np.arange(n_(d)) / SR; f = 190 * 2 ** (semi / 12)
    x = np.sin(2 * np.pi * f * t * (1 + 0.05 * np.exp(-t / 0.008))) * np.exp(-t / 0.026) + 0.42 * np.sin(2 * np.pi * f * 2.31 * t + 1) * np.exp(-t / 0.014) + 0.24 * np.sin(2 * np.pi * f * 4.07 * t + 2) * np.exp(-t / 0.008)
    m = n_(0.005); c = noise(0.005, 1500, 7000) * np.linspace(1, 0, m) ** 1.5; x[:m] += 0.55 * click * c; x[:12] *= np.linspace(0, 1, 12); return fade(x, 0.0001, 0.02)
def tap(e):
    soft = e.get('soft'); x = knock(e['semi'], 0.35 if soft else 1); put(x, e['t'], 0.36 * e['g'], e['x'])
    if e.get('lock'):
        d = 0.16; t = np.arange(n_(d)) / SR; put(fade(np.sin(2 * np.pi * 660 * t) * np.exp(-t / 0.05) + 0.2 * np.sin(2 * np.pi * 1322 * t) * np.exp(-t / 0.03), 0.002, 0.03), e['t'], 0.13 * e['g'], e['x'])
def wipe(e):
    d = max(0.35, e['d']); t = np.arange(n_(d)) / SR; env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.3
    x = noise(d, 110, 900) * env * slow(d, 22, 0.75, 1) + 0.10 * noise(d, 2200, 5200) * env ** 2 * slow(d, 60, 0.4, 1)
    a = np.linspace(0, 1, len(x)); i = n_(e['t']); s = np.stack([x * np.cos(a * np.pi / 2 * 0.6 + 0.3), x * np.sin(a * np.pi / 2 * 0.6 + 0.3)], 1) * 0.36 * e['g']; dry[i:i + len(s)] += s; wet[i:i + len(s)] += s * 0.35
def sweep(d, f0, f1, wide=0.7):
    """Air: noise through a band that slides from f0 to f1."""
    x = rng.standard_normal(n_(d) + 2048); n = len(x); size = 1024; hop = 256; w = np.hanning(size); out = np.zeros(n + size); f = np.fft.rfftfreq(size, 1 / SR)
    for i in range(0, n - size, hop):
        c = f0 * (f1 / f0) ** min(1, i / (d * SR)); out[i:i + size] += np.fft.irfft(np.fft.rfft(x[i:i + size] * w) * np.exp(-0.5 * (np.log2(np.maximum(f, 1) / c) / wide) ** 2)) * w
    return out[512:512 + n_(d)] * 0.9
def swish(e):
    d = e['d']; t = np.arange(n_(d)) / SR; put(fade(sweep(d, 900, 420) * np.sin(np.pi * t / d) ** 1.6, 0.01, 0.02), e['t'], 0.30 * e['g'])
def snap(e):
    for dt, g, f in [(0, 1, 2600), (0.012, 0.8, 3300), (0.27, 0.10, 4100), (0.335, 0.07, 4800), (0.41, 0.05, 4500)]:
        d = 0.05; t = np.arange(n_(d)) / SR; put(fade(noise(d, 1200, 9000) * np.exp(-t / 0.0022) + 0.8 * np.sin(2 * np.pi * f * t) * np.exp(-t / 0.004) + 0.5 * np.sin(2 * np.pi * f * 0.37 * t) * np.exp(-t / 0.008), 0.0002, 0.01), e['t'] + dt, 0.40 * g * e['g'], e['x'])
def fall(e):
    """Taps that always climb out of hearing and never get anywhere: three rows an octave apart, louder in the middle."""
    step, k, t = 0.115, 0, 0.0
    while t < e['d'] - 0.03:
        for j in range(3):
            s = (k * 1.5 + 12 * j) % 36; put(knock(s - 4, 0.6), e['t'] + t, 0.36 * e['g'] * np.exp(-0.5 * ((s - 15) / 8.5) ** 2) * (0.6 + 0.4 * (k % 3 == 0)), 505)
        k += 1; t += step
def gather(e):
    d = e['d']; t = np.arange(n_(d)) / SR; put(fade(sweep(d, 380, 2600) * (t / d) ** 1.8, 0.01, 0.03), e['t'], 0.36 * e['g'])
def paper(e):
    d = e['d']; t = np.arange(n_(d)) / SR; g = (slow(d, 45, 0, 1) ** 3) * 1.6 + 0.12; put(fade(noise(d, 900, 5200) * g * np.sin(np.pi * t / d) ** 0.9, 0.02, 0.08), e['t'], 0.20 * e['g'], 560, 0.2)
def pen(e):
    d = e['d']; t = np.arange(n_(d)) / SR; x = noise(d, 600, 2000) * slow(d, 7, 0.75, 1) * slow(d, 40, 0.9, 1); put(fade(x, 0.02, 0.05), e['t'], 0.165 * e['g'], 540, 0.25); put(knock(5, 0.3), e['t'], 0.10, 393, 0.2)
def low(e):
    d = e['d']; t = np.arange(n_(d)) / SR; env = np.minimum(1, t / 0.05) * np.exp(-t / 1.25)
    x = np.sin(2 * np.pi * 110 * t) + 0.5 * np.sin(2 * np.pi * 220.4 * t) * np.exp(-t / 0.9) + 0.22 * np.sin(2 * np.pi * 330.9 * t) * np.exp(-t / 0.6) + 0.08 * np.sin(2 * np.pi * 551 * t) * np.exp(-t / 0.3); put(fade(x * env, 0.01, 0.3), e['t'], 0.24 * e['g'], 540, 0.4)
def wind(e):
    """Air rushing past, then the surface: the top is cut away in half a second."""
    d, cut = e['d'], 0.5; full = d + cut + 0.5; t = np.arange(n_(full)) / SR; rise = np.clip(t / d, 0, 1) ** 1.7
    for ch, x_ in ((0, 200), (1, 880)):
        x = np.concatenate([sweep(d, 260, 1500, 1.0), sweep(cut + 0.5, 1500, 900, 1.3)])[:len(t)]; x = x * slow(full, 5, 0.75, 1) * rise
        size, hop, w = 1024, 256, np.hanning(1024); y = np.zeros(len(x) + size); f = np.fft.rfftfreq(size, 1 / SR); xp = np.concatenate([x, np.zeros(size)])
        for i in range(0, len(x), hop):
            u = np.clip((i / SR - d) / cut, 0, 1); fc = 8000 * (400 / 8000) ** u; y[i:i + size] += np.fft.irfft(np.fft.rfft(xp[i:i + size] * w) / (1 + (f / fc) ** 4)) * w
        y = y[:len(x)] * 0.66 * np.where(t > d, np.exp(-(t - d) / 0.35), 1); put(fade(y, 0.03, 0.1), e['t'], 0.55, x_, 0.1)
    p = e['t'] + d; q = np.arange(n_(1.4)) / SR  # the plunge itself
    put(fade(np.sin(2 * np.pi * (62 * q + 46 * 0.09 * (1 - np.exp(-q / 0.09)))) * np.exp(-q / 0.30) * 1.1 + noise(1.4, 60, 420) * np.exp(-q / 0.22) * 0.9, 0.006, 0.2), p, 0.42, 540, 0.3)
    for _ in range(26):  # bubbles
        b = p + 0.06 + rng.exponential(0.45); d2 = rng.uniform(0.03, 0.08); s = np.arange(n_(d2)) / SR; f = rng.uniform(320, 900); put(np.sin(2 * np.pi * (f * s + 2.2 * f * s * s)) * np.sin(np.pi * s / d2) ** 2, b, 0.045 * rng.uniform(0.3, 1) * np.exp(-(b - p) / 0.8), rng.uniform(200, 880), 0.5)
def sea(e):
    d = e['d']; t = np.arange(n_(d)) / SR; up = np.clip(t / 0.9, 0, 1) ** 0.8; down = np.clip((d - t) / 0.7, 0, 1) ** 1.2
    for x_, k in ((230, 0.0), (850, 1.7)):
        x = 0.55 * np.sin(2 * np.pi * 55 * t + k) + 0.45 * np.sin(2 * np.pi * 55.31 * t) + 0.40 * np.sin(2 * np.pi * 82 * t) + 0.32 * np.sin(2 * np.pi * 82.43 * t + k) + 0.30 * np.sin(2 * np.pi * 165.2 * t + k) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.23 * t + k)) + 0.15 * np.sin(2 * np.pi * 247 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.31 * t + k))
        w = noise(d, 160, 620) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.19 * t + k)) * 0.85 + 0.12 * noise(d, 700, 1700) * slow(d, 1.2, 0.2, 1)
        put(x * up * down * 0.75 + w * up * down * 1.0, e['t'], 0.145, x_, 0.0)
def ping(e):
    d = 2.6; t = np.arange(n_(d)) / SR; x = (np.sin(2 * np.pi * 1150 * t) + 0.35 * np.sin(2 * np.pi * 1151.7 * t)) * 10 ** (-3 * t / 1.5 / 1.2) + 0.10 * np.sin(2 * np.pi * 3177 * t) * np.exp(-t / 0.06); x = fade(x * np.minimum(1, t / 0.004), 0.002, 0.3)
    for dt, g, x_, fc in [(0, 1, e['x'], None), (0.46, 0.34, 880, 1500), (0.95, 0.15, 220, 1100)]: put(band(x, None, fc) if fc else x, e['t'] + dt, 0.17 * g * e['g'], x_, 0.8)

kinds = dict(line=line, write=write, tap=tap, wipe=wipe, swish=swish, snap=snap, fall=fall, gather=gather, paper=paper, pen=pen, low=low, wind=wind, sea=sea, ping=ping, dab=lambda e: put(knock(9, 1.2), e['t'], 0.085 * e['g'], e['x']))
for e in score['sounds']: kinds[e['k']](e)

# a small hard room: a few early bounces and a short tail
ir = np.zeros((n_(0.32), 2)); q = np.arange(len(ir)) / SR
for c in (0, 1):
    for _ in range(9): ir[n_(rng.uniform(0.006, 0.045)), c] += rng.choice([-1, 1]) * rng.uniform(0.2, 0.5)
    ir[:, c] += band(rng.standard_normal(len(ir)), 200, 4200) * np.exp(-q / 0.055) * 0.05
room = np.stack([fftconvolve(wet[:, c], ir[:, c])[:len(wet)] for c in (0, 1)], 1) * 0.42
hush = np.stack([noise(len(dry) / SR, 80, 2500) for _ in (0, 1)], 1)[:len(dry)]; hush *= 10 ** (-60 / 20) / hush.std(); hush[n_(37.35):] = 0; hush[n_(37.30):n_(37.35)] *= np.linspace(1, 0, n_(37.35) - n_(37.30))[:, None]
mix = (dry + room)[:N]
# The board is quiet work and the sea is not: bring them to one level, and round the hardest taps as a microphone in the room would.
level = np.interp(np.arange(N) / SR, [0, 37.3, 37.4, 46.2, 46.4, 47.6, 48.7, LONG], [2.3, 2.3, 2.0, 2.0, 1.25, 1.15, 1.15, 1.15]); mix *= level[:, None]; mix = 0.85 * np.tanh(mix / 0.85)
mix += hush[:N]
for a, b in score['silences']:  # true silence: 50 ms to close, 5 ms to open
    i, j, k = n_(a), n_(b), n_(0.05); mix[i:i + k] *= np.linspace(1, 0, k)[:, None] ** 2; mix[i + k:j] = 0
mix[-n_(0.02):] *= np.linspace(1, 0, n_(0.02))[:, None]
mix = sosfilt(butter(2, 32, 'high', fs=SR, output='sos'), mix, axis=0)
for a, b in score['silences']: mix[n_(a + 0.05):n_(b)] = 0
print(f'peak {20 * np.log10(np.abs(mix).max()):.1f} dBFS')
wavfile.write(sys.argv[2], SR, (mix / max(1, np.abs(mix).max() / 0.98)).astype(np.float32))
