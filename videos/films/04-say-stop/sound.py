#!/usr/bin/env python3
"""The whole sound of "Say Stop", made here: the spoken lines, a double bass from the FluidR3 soundfont, and everything else from noise and sines.

  python3 videos/films/04-say-stop/sound.py /tmp/films/04      reads voice/*.wav there and cues.json here, writes mix.wav (48 kHz stereo)
Prints how loud the voice and the bed under it are, shot by shot. Every time comes from cues.json, the same list the pictures use.
"""
import json, pathlib, subprocess, sys
import mido, numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt, sosfiltfilt

HERE = pathlib.Path(__file__).parent; TMP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/films/04')
Q = json.loads((HERE / 'cues.json').read_text()); SR = 48000; N = round(Q['frames'] / Q['fps'] * SR); LONG = N / SR
dice = np.random.default_rng(4); db = lambda x: 10 ** (x / 20); T = np.arange(N) / SR

# ---------- tools ----------
def band(x, lo=None, hi=None, order=2):
    kind, f = ('band', [lo, hi]) if lo and hi else ('high', lo) if lo else ('low', hi)
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def noise(sec): return dice.standard_normal(int(sec * SR))
def brown(sec): x = np.cumsum(noise(sec)); x = band(x, lo=12); return x / np.sqrt(np.mean(x ** 2))
def unit(x): return x / (np.abs(x).max() + 1e-9)
def ease(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def edges(x, a=0.004, b=0.01):
    x = x.copy(); n, m = max(1, int(a * SR)), max(1, int(b * SR)); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
def struck(freqs, decays, amps, sec):
    """A thing that is hit: partials that die at their own speed."""
    t = np.arange(int(sec * SR)) / SR; return edges(sum(a * np.sin(2 * np.pi * f * t + p) * np.exp(-t / d) for f, d, a, p in zip(freqs, decays, amps, dice.uniform(0, 6.28, len(freqs)))), 0.0015)
def curve(points):
    """A smooth line through (time, level in dB) points, for the whole film. Below -80 dB is silence."""
    t, v = zip(*points); g = db(np.interp(T, t, v)); g[np.interp(T, t, v) <= -80] = 0; return g

class Bus:
    def __init__(self): self.x = np.zeros((N, 2))
    def add(self, x, at, level=0.0, pan=0.0):
        """level in dB; pan from -1 to 1, equal power."""
        i = round(at * SR); x = np.asarray(x) * db(level); j0, j1 = max(0, -i), min(len(x), N - i)
        if j1 > j0: a = (pan + 1) * np.pi / 4; self.x[i + j0:i + j1, 0] += x[j0:j1] * np.cos(a) * 1.414; self.x[i + j0:i + j1, 1] += x[j0:j1] * np.sin(a) * 1.414
def room(x, sec, wet, dull=5200, seed=1):
    """A small room: a few early knocks off the walls and a short tail, different left and right."""
    r = np.random.default_rng(seed); n = int(sec * 2.2 * SR); t = np.arange(n) / SR; out = np.zeros((len(x), 2))
    for ch in (0, 1):
        ir = r.standard_normal(n) * np.exp(-6.9 * t / sec) * (t > 0.011); ir = band(band(ir, hi=dull), lo=180)
        for at, g in zip(r.uniform(0.004, 0.028, 5), (5, 4, 3.4, 2.6, 2)): ir[int(at * SR)] += g * r.choice([-1, 1])
        out[:, ch] = fftconvolve(x if x.ndim == 1 else x[:, ch], ir / np.sqrt(np.sum(ir ** 2)))[:len(x)]
    return out * db(wet)

# ---------- voice ----------
voice_dry, voice_room = np.zeros(N), np.zeros(N); LEVEL = -20.0
for name, at in Q['voice'].items():
    s, sr = sf.read(TMP / 'voice' / f'{name}.wav'); s = resample_poly(s, SR, sr); s = band(s, lo=70)
    env = np.sqrt(sosfiltfilt(butter(2, 18, fs=SR, output='sos'), s ** 2).clip(1e-9)); loud = env > env.max() * 0.12
    s *= db(LEVEL) / np.sqrt(np.mean(s[loud] ** 2))   # every line equally loud
    e = np.sqrt(sosfiltfilt(butter(2, 18, fs=SR, output='sos'), s ** 2).clip(1e-9)); over = np.maximum(0, 20 * np.log10(e / db(LEVEL - 1))); s *= db(-over * 0.55)  # loud words are held back a little
    s *= db(LEVEL) / np.sqrt(np.mean(s[loud] ** 2)); i = round(at * SR); s = edges(s, 0.003, 0.02); voice_dry[i:i + len(s)] += s
    if not 27 < at < 45: voice_room[i:i + len(s)] += s * (0.55 if 50 < at < 65 else 1)
voice = np.repeat(voice_dry[:, None], 2, 1) + room(voice_room, 0.32, -14.5, 4200, 3)
talk = np.sqrt(sosfiltfilt(butter(1, 1.6, fs=SR, output='sos'), voice_dry ** 2).clip(0)); talk = ease(talk / db(LEVEL) * 1.5)  # 0 to 1 where somebody is speaking

# ---------- double bass: General MIDI 33, D minor, 72 to the minute, down the scale with the lift ----------
BEAT, START, STOP = 60 / 72, 0.42, 24.45
LINE = [50, 53, 52, 50, 48, 45, 46, 45, 43, 46, 45, 41, 43, 40, 41, 38, 41, 45, 43, 41, 40, 38, 36, 38, 40, 41, 43, 40, 37]   # it stops on the note before home
HOME = [(68.59 - 3 * BEAT - 0.42, 33, 70), (68.59 - 3 * BEAT, 38, 84), (68.59 - 2 * BEAT, 45, 88), (68.59 - BEAT, 48, 86), (68.59, 49, 92)]   # and is picked up again; the next note is the first of the film
notes = [(START + i * BEAT + dice.normal(0, 0.005), k, 96 if i % 2 == 0 else 86) for i, k in enumerate(LINE)] + [(START + (i + 0.64) * BEAT, LINE[i], 46) for i in (3, 7, 11, 17, 21, 25)]
def bass(events, name):
    m = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=500000)); tr.append(mido.Message('program_change', program=32))
    ev = sorted([(t, 'note_on', k, v) for t, k, v in events] + [(t + (BEAT * 0.97 if v > 60 else 0.16), 'note_off', k, 0) for t, k, v in events]); now = 0
    for t, kind, k, v in ev: tick = round(t * 960); tr.append(mido.Message(kind, note=k, velocity=v, time=tick - now)); now = tick
    m.save(TMP / f'{name}.mid'); subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.8', '-r', str(SR), '-F', str(TMP / f'{name}.wav'), '/usr/share/sounds/sf2/FluidR3_GM.sf2', str(TMP / f'{name}.mid')], check=True, capture_output=True)
    x, _ = sf.read(TMP / f'{name}.wav'); x = x.mean(1)[:N]; return np.pad(x, (0, N - len(x)))
b = bass(notes, 'bass') * (1 - ease((T - STOP) / 0.035)) + bass(HOME, 'bass-home') * (T > 60)
b = b / np.sqrt(np.mean(b[SR:20 * SR] ** 2)) * db(-20); b = b + 0.5 * band(np.tanh(b * 9) / 9, 160, 1800) + 0.8 * band(b, 700, 2600)   # some string and wood, so that a phone can play it
bassline = np.repeat(b[:, None], 2, 1); bassline += room(b, 0.4, -19, 3000, 5) * (1 - ease((T - STOP) / 0.05) + (T > 60))[:, None].clip(0, 1); bassline *= db(-6 - 4.5 * talk)[:, None]

# ---------- the lift ----------
fx, wet = Bus(), Bus()   # wet goes through the room of the shaft
moves = [(a, z) for a, z, *_ in Q['lift']['moves']]; speed = np.zeros(N)
for a, z in moves: u = np.clip((T - a) / (z - a), 0, 1); speed += (u ** 2.1 * (1 - u) ** 1.8) / 0.0702
a, z = Q['lift']['home']; u = (T - a) / (z - a); speed += np.where((u > 0) & (u < 1), (1 - np.clip(u, 0, 1)) ** 0.9 * 1.25 * ease(u / 0.06), 0)
speed += 0.45 * np.where(T < 0.4, ease(T / 0.05) * (1 - ease((T - 0.3) / 0.1)), 0)
hum = sum(a * np.sin(2 * np.pi * f * T + p) for f, a, p in ((50, 1, 0), (100, 0.35, 1), (150, 0.62, 2), (250, 0.2, 0.4), (350, 0.09, 1.9))) * (1 + 0.08 * np.sin(2 * np.pi * 0.7 * T))
hum *= curve([(0, -37), (26.1, -37), (27.5, -90), (44.98, -90), (45.1, -40), (45.5, -38), (47.6, -50), (49.4, -90), (65.69, -90), (65.75, -36), (67, -38), (69, -37)]) * db(6 * np.clip(speed, 0, 1))
run = brown(LONG); rail = band(noise(LONG), 380, 1500) * (0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(9 + 15 * speed) / SR))    # weight, and rollers on the rail
hum += band(run, 45, 420) * db(-29) * speed ** 1.2 + rail * db(-40) * speed ** 1.4
for t0, sec in ((Q['lift']['home'][0], 0.52),):  # the motor pulls up, rising a fifth
    n = int(sec * SR); t = np.arange(n) / SR; f = 73.4 * 1.5 ** ease(t / (sec * 0.8)); ph = 2 * np.pi * np.cumsum(f) / SR; m = sum(np.sin(k * ph) / k ** 1.25 for k in range(1, 12)); wet.add(edges(band(m, 60, 1500), 0.03, 0.12), t0, -25)
def brake(at, level=0.0):
    hiss = edges(band(noise(0.06), 500, 3800), 0.004, 0.03); clunk = struck([58, 93, 171, 322], [0.12, 0.08, 0.05, 0.025], [1, 0.7, 0.4, 0.2], 0.4)
    wet.add(unit(hiss), at - 0.045, -31 + level); wet.add(unit(clunk), at - 0.005, -20 + level); wet.add(unit(struck([512, 1210, 1890], [0.03, 0.022, 0.015], [1, 0.5, 0.3], 0.15)), at + 0.02, -36 + level)
brake(0.4, -2)
for i, (_, z) in enumerate(moves): brake(z, 1.5 if i == 4 else 0)
brake(Q['lift']['home'][1])
for a, _ in moves: wet.add(unit(struck([76, 140, 410], [0.06, 0.04, 0.02], [1, 0.5, 0.25], 0.2)), a, -29)

def strain(sec, seed):
    """A steel rope taking weight: it sticks and slips, faster as the load comes on, in the hollow of the shaft."""
    r = np.random.default_rng(seed); n = int(sec * SR); x = np.zeros(n); t = 0.0
    while t < sec - 0.01: i = int(t * SR); x[i] = (0.35 + 0.65 * r.random()) * (0.35 + 0.65 * ease(t / 0.4)) * (1 - 0.92 * ease((t - 0.48) / (sec - 0.48))); t += r.uniform(0.75, 1.25) / (34 + 72 * ease(t / 0.55))
    y = sum(g * sosfilt(butter(1, [f * 0.94, f * 1.06], 'band', fs=SR, output='sos'), x) for f, g in ((236, 1), (418, 0.9), (655, 0.6), (1130, 0.42), (1870, 0.22), (2950, 0.1)))
    return unit(y) + 0.18 * unit(band(noise(sec), 200, 900)) * ease(np.arange(n) / SR / 0.3) * (1 - ease((np.arange(n) / SR - 0.45) / (sec - 0.45)))
cable = strain(1.25, 21); cut = int(0.4 * SR)          # its first 0.4 s end the film, the rest begins it, so the loop has one unbroken creak
wet.add(cable[:cut], LONG - 0.4, -21); wet.add(cable[cut:], 0, -21)
wet.add(unit(struck([49, 74, 118], [0.3, 0.2, 0.1], [1, 0.6, 0.3], 0.9)), 0.02, -21)

# ---------- floor bells. The last floor has none ----------
PITCH = {'C5': 523.25, 'A4': 440.0, 'F4': 349.23, 'D4': 293.66, 'Bb3': 233.08}
for at, name in Q['bells']:
    f = PITCH[name]; x = struck([f, f * 1.003, f * 2.76, f * 5.4, f * 8.9], [1.4 / 2.6, 1.4 / 2.4, 0.26, 0.11, 0.04], [1, 0.45, 0.34, 0.14, 0.05], 2.4); x[:240] += band(noise(0.005), 1500, 6000) * np.linspace(0.06, 0, 240)
    if name == 'D4':  # through water
        w = np.arange(len(x)) / SR; x = band(band(x, hi=620), hi=620); x = np.interp(w + 0.0011 * np.sin(2 * np.pi * 5.2 * w) * np.minimum(1, w * 4), w, x)
    wet.add(unit(x), at, {'A4': -24.5, 'D4': -20.5, 'Bb3': -26.5}.get(name, -23.5), 0.12)

# ---------- what is in the rooms ----------
for i, at in enumerate(Q['bowl'][1:]):  # the bowl rocks on the boards, softer each time
    wet.add(unit(struck([417, 1034, 1720, 2610], [0.05, 0.035, 0.02, 0.012], [1, 0.55, 0.3, 0.12], 0.3)) + 0.3 * unit(np.pad(edges(band(noise(0.02), 200, 1400)), (0, int(0.28 * SR)))), at, -27 - 3 * i, -0.05)
a, z = Q['feather']; n = int(1.75 * SR); t = np.arange(n) / SR; w = band(noise(1.75), 500, 2600) * (0.12 + np.sin(4 * np.pi * np.clip(t / (z - a), 0, 1)) ** 2) * ease(t / 0.3) * (1 - ease((t - 1.5) / 0.2)); fx.add(w, a, -43)
fx.add(edges(band(noise(0.09), 900, 5000), 0.01, 0.07), z - 0.02, -40)
a, z = Q['lift']['moves'][2][1], Q['lift']['moves'][3][0] + 0.2; n = int((z - a) * SR); t = np.arange(n) / SR; shut = ease(t / 0.25) * (1 - ease((t - (z - a - 0.3)) / 0.3))
fx.add(band(brown(z - a), 60, 340) * shut, a, -43)                    # water behind glass
for at in np.arange(a + 0.25, z - 0.2, 0.23):  # the bubbles of the tank
    d = 0.05 + 0.04 * dice.random(); t = np.arange(int(d * SR)) / SR; f0 = dice.uniform(420, 900); fx.add(edges(np.sin(2 * np.pi * (f0 * t + f0 * 3.2 * t ** 2)) * np.exp(-t / 0.02), 0.004), at + dice.uniform(-0.09, 0.09), dice.uniform(-46, -40), 0.55)
for i, at in enumerate(Q['tank']['scrapes']):  # three dry rasps
    d = 0.17; t = np.arange(int(d * SR)) / SR; grit = np.abs(band(noise(d), 60, 210)); x = band(noise(d), 1100, 5200) * grit * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.7; fx.add(edges(unit(x), 0.006, 0.05), at - 0.015, -21 - i, 0.25)
for a, z, x0, x1 in Q['rolls'] + [[Q['nudge'][0], Q['nudge'][1], 780, 806]]:  # a wooden ball on boards: a rumble that turns with it
    n = int((z - a) * SR); u = np.arange(n) / n; v = np.where(u < 0.22, u / 0.22, (1 - (u - 0.22) / 0.78).clip(0) ** 1.27); s = np.cumsum(v) / v.sum() * abs(x1 - x0); turn = 0.55 + 0.45 * np.cos(2 * np.pi * s / 72)
    x = band(noise(z - a), 170, 900) * v ** 1.3 * turn + 0.35 * band(noise(z - a), 900, 2400) * v ** 2 * turn; i = round(a * SR); pan = np.interp(s, [0, abs(x1 - x0)], [(x0 - 480) / 620, (x1 - 480) / 620]); q = (pan + 1) * np.pi / 4; g = db(-33 if x0 != 780 else -39)
    x = edges(x, 0.02, 0.05); fx.x[i:i + n, 0] += x * np.cos(q) * 1.414 * g; fx.x[i:i + n, 1] += x * np.sin(q) * 1.414 * g
wood = lambda: struck([388, 905, 1490, 2230], [0.035, 0.026, 0.016, 0.01], [1, 0.7, 0.35, 0.2], 0.2)
wet.add(unit(wood()), Q['nudge'][0], -20, 0.4)
for a, *_ in Q['rolls'][:1]: wet.add(unit(wood()), a, -34, -0.2)
k = Q['tally']; ticks = k['from'] + (k['to'] - k['from']) * (np.arange(1, k['count'] + 1) / k['count']) ** (1 / k['power'])
for i, at in enumerate(ticks):  # chalk, one tick a stroke, until they run together
    d = 0.028; x = band(noise(d), dice.uniform(1500, 2100), dice.uniform(3800, 5600)) * np.exp(-np.arange(int(d * SR)) / SR / 0.009); fx.add(edges(unit(x), 0.001, 0.008), at, dice.uniform(-38, -34.5) - 3 * i / 117, -0.5 + (i // 5 % 12) / 12)

# ---------- the shutter ----------
def clank(level_low=1.0): return unit(struck([level_low * f for f in (182, 431, 687, 1240, 2105, 3170)], [0.05, 0.04, 0.03, 0.02, 0.014, 0.008], [0.8, 1, 0.7, 0.45, 0.25, 0.12], 0.25))
wet.add(clank(0.8), Q['shutter']['jerk'], -19)
for j, (at, _) in enumerate(Q['shutter']['pulls']):
    d = 0.21; n = int(d * SR); rattle = band(noise(d), 700, 3600) * np.abs(band(noise(d), 20, 60)); wet.add(edges(unit(rattle) * np.hanning(n) ** 0.5, 0.01, 0.06), at, -27)
    for i in range(7): wet.add(clank(dice.uniform(0.94, 1.08)), at + 0.19 * (1 - (1 - i / 7) ** 0.55) + dice.uniform(0, 0.004), -21.5 - 1.1 * i, 0.15 * (-1) ** i)
    wet.add(clank(0.7), at + 0.2, -24 if j < 4 else -18)
wet.add(unit(struck([66, 121, 240], [0.16, 0.1, 0.05], [1, 0.6, 0.3], 0.6)), Q['shutter']['open'] - 0.03, -21)

# ---------- the dark room: next to nothing, and the needle's spring ----------
tone = band(brown(LONG), 50, 900); tone /= np.sqrt(np.mean(tone ** 2)); a, z = Q['shutter']['open'], 45.0; tone *= db(-53) * ease((T - a) / 0.25) * (1 - ease((T - z) / 0.4))
def spring(at, sec, rate, level):
    n = int(sec * SR); x = np.zeros(n); t = 0.0
    while t < sec - 0.02: u = t / sec; x[int(t * SR)] = dice.uniform(0.5, 1) * np.sin(np.pi * min(1, u * 1.02)) ** 0.6; t += dice.uniform(0.85, 1.15) / (rate * (1.5 - 1.1 * u))
    y = sum(g * sosfilt(butter(1, [f * 0.95, f * 1.05], 'band', fs=SR, output='sos'), x) for f, g in ((540, 1), (1310, 0.8), (2240, 0.5), (3650, 0.22))); fx.add(edges(unit(y), 0.004, 0.05), at, level, 0.05)
spring(Q['dial']['one'], 0.2, 60, -27); a, z = Q['dial']['seventy']; spring(a, z - a - 0.15, 46, -25)
fx.add(unit(struck([830, 1940, 3100], [0.05, 0.03, 0.02], [1, 0.5, 0.2], 0.3)), a + 1.02, -38)
wet.add(unit(struck([95, 230, 610, 1420], [0.07, 0.04, 0.02, 0.01], [1, 0.7, 0.5, 0.2], 0.3)), Q['lampOn'], -27)
for i, at in enumerate(Q['dark']): wet.add(unit(struck([120, 310, 760], [0.05, 0.03, 0.015], [1, 0.6, 0.35], 0.25)), at, -30 - i)

# ---------- the sea ----------
sea = np.stack([band(brown(LONG), hi=400) for _ in (0, 1)], 1); mid = sea.mean(1, keepdims=True); sea = 0.75 * sea + 0.5 * mid; sea /= np.sqrt(np.mean(sea ** 2))
sea *= (curve([(0, -90), (49.0, -90), (50.0, -37), (50.9, -28.5), (52.5, -30), (56.2, -30), (56.5, -34), (65.6, -34), (65.7, -44), (66.0, -90), (69, -90)]) * (1 + 0.22 * np.sin(2 * np.pi * T / 5.3)))[:, None]
n = int(3.4 * SR); t = np.arange(n) / SR; br = np.stack([band(noise(3.4), 260, 1500) for _ in (0, 1)], 1); breath = br * (ease(t / 1.7) * (1 - ease((t - 1.6) / 1.8)))[:, None] * db(-36); i = round(48.9 * SR); sea[i:i + n] += breath   # one long breath of water
for name, k, pan in (('bee', 0.72, -0.15), ('machine', 0.41, 0.2)):  # the site's own pings
    f = 880 - 520 * k; t = np.arange(int(1.9 * SR)) / SR; p = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.42) + 0.12 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.15); p = edges(p, 0.006, 0.2); at = Q['loose'][name][1]
    for d, g in ((0, -22), (0.31, -33), (0.62, -41)): fx.add(p, at + d, g, pan)
fx.add(unit(struck([210, 640, 1370], [0.03, 0.02, 0.01], [1, 0.8, 0.4], 0.15)), Q['bee page'], -25)   # a finger on glass

# ---------- together ----------
shaft = wet.x + room(wet.x, 0.75, -12, 3600, 9)
bed = bassline + hum[:, None] + shaft + fx.x + sea; bed *= db(-3.6 * talk)[:, None]; bed += tone[:, None] * np.array([1, 1])
mix = voice + bed
n = int(0.003 * SR); mix[:n] *= np.linspace(0, 1, n)[:, None]; mix[-n:] *= np.linspace(1, 0, n)[:, None]
print(f'peak {20 * np.log10(np.abs(mix).max()):.1f} dBFS'); assert np.abs(mix).max() < 1
sf.write(TMP / 'mix.wav', mix.astype(np.float32), SR, subtype='FLOAT')

rms = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-6)
print('line   from    voice   bed   voice over bed'); timing = {r['id']: r['seconds'] for r in json.loads((TMP / 'voice' / 'timings.json').read_text())}
for name, at in Q['voice'].items():
    s = slice(round(at * SR), round((at + timing[name]) * SR)); v = voice[s].mean(1); on = np.abs(v) > db(-45); print(f'{name:>4} {at:6.2f} {rms(v[on]):8.1f} {rms(bed[s]):6.1f} {rms(v[on]) - rms(bed[s]):8.1f}')
for name, a, z in (('silence 29.55-30.45', 29.55, 30.45), ('dark, no words 36.5-37.2', 37.16, 37.28), ('bass 24.5-65.6', 24.5, 65.6)): x = (bassline if name.startswith('bass') else mix)[round(a * SR):round(z * SR)]; print(f'{name:>26} {rms(x):7.1f} dB')
