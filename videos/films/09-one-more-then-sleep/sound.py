#!/usr/bin/env python3
"""All the sound of "One More, Then Sleep", from the same cues as the picture.
  python sound.py voice/ strokes.json mix.wav     needs numpy, scipy, soundfile, mido, fluidsynth and the FluidR3 soundfont
Levels are rms in dBFS. The voice sits at -20, and finish.py lifts the whole mix afterwards by one fixed amount."""
import json, pathlib, subprocess, sys, tempfile
import mido, numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt, sosfiltfilt

HERE = pathlib.Path(__file__).parent; C = json.loads((HERE / 'cues.json').read_text()); VOICE, STROKES, OUT = map(pathlib.Path, sys.argv[1:4])
SR, LEN = 48000, C['length']; N = SR * LEN; T = np.arange(N) / SR; rand = np.random.default_rng(9); db = lambda x: 10 ** (x / 20)
band = lambda s, lo, hi, order=2: sosfiltfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), s, axis=0)
low = lambda s, f, order=2: sosfiltfilt(butter(order, f, 'lowpass', fs=SR, output='sos'), s, axis=0)
rms = lambda s: np.sqrt(np.mean(np.square(s)) + 1e-20); level = lambda s, d: s * db(d) / rms(s); line = lambda *p: np.interp(T, [a for a, _ in p], [b for _, b in p])
noise = lambda sec: rand.normal(0, 1, int(sec * SR)); smooth = lambda u: (lambda v: v * v * (3 - 2 * v))(np.clip(u, 0, 1))

def put(bus, s, t, gain=1.0, pan=0.0):
    i = int(round(t * SR)); s = s[:max(0, N - i)] * gain; a = (pan + 1) * np.pi / 4; bus[i:i + len(s), 0] += s * np.cos(a) * 1.414; bus[i:i + len(s), 1] += s * np.sin(a) * 1.414
def room(sec, bright, seed):   # a small soft room: decaying noise, darker as it dies
    g = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR; r = low(g.normal(0, 1, (n, 2)), bright) * np.exp(-t * 6.9 / sec)[:, None]; r[:int(.004 * SR)] = 0; return r / np.sqrt((r ** 2).sum(0))
def wet(bus, sec, bright, mix, seed): r = room(sec, bright, seed); return bus + mix * np.stack([fftconvolve(bus[:, c], r[:, c])[:N] for c in (0, 1)], 1)

bus = {k: np.zeros((N, 2)) for k in ('voice', 'box', 'crayon', 'rain', 'paper', 'sea', 'pings')}

# ---------- the parent
said = np.zeros(N)
for name, t in C['voice'].items():
    s, sr = sf.read(VOICE / f'{name}.wav'); s = resample_poly(s, SR, sr); s = sosfilt(butter(2, 75, 'highpass', fs=SR, output='sos'), s); n = int(.004 * SR); s[:n] *= np.linspace(0, 1, n)
    hiss = sosfiltfilt(butter(4, 4800, 'highpass', fs=SR, output='sos'), s); much = low(np.abs(hiss), 60); s = s - hiss * (1 - np.minimum(1, .5 * rms(s) / np.maximum(much, 1e-6)) ** .7)   # her s is sharp in places
    s = level(s, -20); put(bus['voice'], s, t, 1.0); i = int(t * SR); said[i:i + len(s)] = 1
bus['voice'] = wet(bus['voice'], .28, 3600, .055, 1); near = low(said, 3)   # near: 1 while she speaks, eased

# ---------- the music box: three notes a bar, running down from 13.8 and stopping for good at 22.5
STOP = 22.5; bars = [[77, 81, 84], [76, 79, 84], [74, 77, 81], [72, 76, 79]]; times, t = [], 0.0
while t < STOP - .2: times.append(t); t += 60 / (92 if t < 13.8 else 92 - 58 * (t - 13.8) / (STOP - 13.8))
times = np.array(times); slow = times > 13.8; times[slow] = 13.8 + (times[slow] - 13.8) * (STOP - 13.8) / (times[-1] - 13.8)
m = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); m.tracks.append(tr); tr += [mido.MetaMessage('set_tempo', tempo=500000), mido.Message('program_change', program=10)]; ev = []
for i, t in enumerate(times):
    tired = smooth((t - 13.8) / (STOP - 13.8)); v = int((86, 68, 74)[i % 3] + rand.integers(-5, 6) - 16 * tired); w = t + (0 if i == 0 or i == len(times) - 1 else rand.normal(0, .004 + .012 * tired))
    ev += [(w, 'note_on', bars[i // 3 % 4][i % 3], v), (w + 2.6, 'note_off', bars[i // 3 % 4][i % 3], 0)]
now = 0
for w, kind, note, v in sorted(ev): k = int(max(0, w) * 1920); tr.append(mido.Message(kind, note=note, velocity=v, time=max(0, k - now))); now = max(now, k)
with tempfile.TemporaryDirectory() as d:
    m.save(f'{d}/box.mid'); subprocess.run(['fluidsynth', '-ni', '-R', '0', '-C', '0', '-g', '0.6', '-F', f'{d}/box.wav', '-r', str(SR), '/usr/share/sounds/sf2/FluidR3_GM.sf2', f'{d}/box.mid'], check=True, capture_output=True); b, _ = sf.read(f'{d}/box.wav')
b = np.pad(b, ((0, max(0, N - len(b))), (0, 0)))[:N]; first = np.flatnonzero(np.abs(b).max(1) > 1e-3)[0]; b = np.roll(b, -max(0, first - 40), axis=0)   # the soundfont waits a little before a note: frame one does not
b = low(b, 6500); b = wet(b, .7, 4200, .2, 2); b *= line((0, 1), (STOP + 1.3, 1), (STOP + 2.4, 0), (LEN, 0))[:, None]   # the last note rings out by itself
bus['box'] = b * db(-32.5) / rms(b[:int(13.8 * SR)]) * (1 - .22 * near)[:, None]

# ---------- crayon: one burst of rough noise for each stroke, as loud as the hand is fast
tooth = low(np.abs(noise(LEN)), 170); tooth /= tooth.mean(); hiss = band(noise(LEN), 1800, 5000); hiss /= rms(hiss); grit = band(noise(LEN), 700, 1700); grit /= rms(grit)
for s in json.loads(STROKES.read_text()):
    n = int((s['dur'] + .03) * SR); i = int(s['from'] * SR); u = np.arange(n) / n; speed = min(3200, s['len'] / s['dur']); hand = np.sin(np.pi * np.clip(u * 1.02, 0, 1)) ** .45 * (.8 + .2 * np.sin(u * 9 + i))
    if i + n >= N: continue
    loud = db(-37 + 9 * np.log10(speed / 700 + .3) + 4 * np.log10(s['w'] / 10)) * (.42 if s['name'] in ('arrows', 'fur') else 1) * (.62 if s['name'] == 'rings' else 1) * ({'old': .7, 'why': .7, 'again': .62}.get(s['name'], 1))
    put(bus['crayon'], (hiss[i:i + n] + .55 * grit[i:i + n]) * tooth[i:i + n] ** 1.6 * hand, s['from'], loud * 1.8, (s['x'] - 540) / 900)
    k = int(.03 * SR); put(bus['crayon'], low(noise(.03), 420) * np.exp(-np.arange(k) / SR * 160), s['from'], loud * 1.5, (s['x'] - 540) / 900)   # the crayon meets the page
bus['crayon'] = wet(bus['crayon'], .25, 5000, .1, 3)

# ---------- rain on a window
def brown(sec, seed): g = np.random.default_rng(seed); n = int(sec * SR); X = np.fft.rfft(g.normal(0, 1, (n, 2)), axis=0); f = np.fft.rfftfreq(n, 1 / SR)[:, None]; return np.fft.irfft(X / np.maximum(f, 90) ** .8 * np.exp(-(f / 5200) ** 2), n, axis=0)
soft = level(brown(LEN, 21), -41); drops = np.zeros((N, 2)); t = 23.6
while t < LEN - .1:
    if t < 45 or t > 75.5:
        f, k = rand.uniform(1300, 3800), int(.05 * SR); u = np.arange(k) / SR; tick = (np.sin(2 * np.pi * f * u) * np.exp(-u * rand.uniform(160, 420)) + .5 * noise(.05) * np.exp(-u * 900)) * np.minimum(1, u / .0006)
        put(drops, tick, t, db(rand.uniform(-46, -31)), rand.uniform(-.8, .8))
    t += rand.exponential(1 / 7.5)
there = line((0, 0), (23.9, 0), (26.0, 1), (43.5, 1), (44.6, 0), (76, 0), (77.2, .62), (LEN - .25, .62), (LEN, 0)); bus['rain'] = (soft + low(drops, 6000)) * there[:, None]
far = low(bus['rain'], 1500); late = line((0, 0), (60, 0), (61, 1), (LEN, 1))[:, None]; bus['rain'] = bus['rain'] * (1 - late) + late * (.7 * far + .45 * bus['rain'])   # far off, when it comes back

# ---------- paper, cloth, switch, button
def sweep(sec, f0, f1, q=1.1):   # noise through a filter that opens and closes
    n = int(sec * SR); x, out, s1, s2 = rand.normal(0, 1, n), np.zeros(n), 0.0, 0.0; f = f0 * (f1 / f0) ** np.sin(np.pi * np.arange(n) / n); g = np.tan(np.pi * f / SR); k = 1 / q
    for i in range(n): a = g[i]; v = (s1 + a * (x[i] - s2)) / (1 + a * (a + k)); y = s2 + a * v; s1 = 2 * v - s1; s2 = 2 * y - s2; out[i] = v
    return out
def turn(t, sec, loud):
    n = int(sec * SR); u = np.arange(n) / n; crisp = 1 + .7 * low(noise(sec), 45) / rms(low(noise(sec), 45)); s = level(sweep(sec, 600, 3000), -30) * np.sin(np.pi * u) ** .8 * np.clip(crisp, .3, 1.7); s[-240:] *= np.linspace(1, 0, 240); put(bus['paper'], s, t, db(loud), .25)
    k = int(.16 * SR); v = np.arange(k) / SR; put(bus['paper'], (low(noise(.16), 520) * 2.2 + .25 * band(noise(.16), 900, 2600)) * np.exp(-v * 34) * np.minimum(1, v / .006), t + sec - .05, db(loud - 27), -.35)   # it lands
for name, (t, d) in C['turns'].items(): turn(t, d, {'blank': -6, 'sea': -3}.get(name, -1))
turn(C['push'][0], C['push'][1], -1)
n = int(.5 * SR); u = np.arange(n) / n; put(bus['paper'], level(band(noise(.5), 500, 1900), -40) * np.sin(np.pi * u) ** 1.4, C['slide'][0], 1)   # one drawing slides out of another
n = int(1.0 * SR); u = np.arange(n) / SR; cloth = band(noise(1.0), 160, 1100) * (np.exp(-((u - .2) / .11) ** 2) + .6 * np.exp(-((u - .52) / .15) ** 2) + .2 * np.exp(-((u - .8) / .08) ** 2)); put(bus['paper'], level(cloth, -35), C['dip'] - .08, 1, -.3)
k = int(.35 * SR); u = np.arange(k) / SR; put(bus['paper'], np.sin(2 * np.pi * (62 + 26 * np.exp(-u * 22)) * u) * np.exp(-u * 15) * np.minimum(1, u / .012), C['dip'] + .1, db(-24), -.3)   # the mattress
for dt, g, f in ((-.004, 0, 2100), (.03, -7, 1500)):   # the lamp: the switch goes over, and settles
    k = int(.05 * SR); u = np.arange(k) / SR; put(bus['paper'], (band(noise(.05), 1200, 6000) * np.exp(-u * 700) + .8 * np.sin(2 * np.pi * f * u) * np.exp(-u * 260) + .5 * np.sin(2 * np.pi * 410 * u) * np.exp(-u * 120)) * np.minimum(1, u / .0004), C['lampOff'] + dt, db(-25 + g), .3)
k = int(.2 * SR); u = np.arange(k) / SR; put(bus['paper'], (np.sin(2 * np.pi * 196 * u) * np.exp(-u * 42) + .5 * np.sin(2 * np.pi * 431 * u) * np.exp(-u * 70) + .25 * band(noise(.2), 700, 2400) * np.exp(-u * 160)) * np.minimum(1, u / .001), C['hand']['press'], db(-23), .2)   # the button
bus['paper'] = wet(bus['paper'], .3, 3800, .12, 4)

# ---------- the sea: two low tones that sink a fourth with the camera and climb back, and water, darker the deeper we are
a, b = C['site']['sink'], C['site']['rise']; deep = np.where(T < b['from'], smooth((T - 44.6) / (a['to'] - 44.6)), 1 - smooth((T - b['from']) / (b['to'] - b['from']))); f = .75 ** deep * (1 + .004 * np.sin(2 * np.pi * .07 * T))
tones = sum(g * np.sin(2 * np.pi * np.cumsum(f * h) / SR + p) * (1 + .3 * np.sin(2 * np.pi * r * T + p)) for h, g, r, p in ((55, 1, .05, 0), (82.5, .8, .08, 1), (110, .28, .06, 2), (165, .14, .09, 3)))
water = brown(LEN, 31); bright, dark = low(water, 900), low(water, 230); bright /= rms(bright); dark /= rms(dark); swell = 1 + .28 * np.sin(2 * np.pi * .11 * T) + .16 * np.sin(2 * np.pi * .23 * T + 1)
inside = line((0, 0), (43.5, 0), (45.0, 1), (63.8, 1), (66.0, .55), (75.4, .55), (76.8, 0), (LEN, 0)); shut = (deep * .85 + .1)[:, None]
bus['sea'] = (level(tones, -35)[:, None] + db(-36) * swell[:, None] * (bright * (1 - shut) * .8 + dark * shut)) * inside[:, None]
n = int(1.3 * SR); u = np.arange(n) / SR; put(bus['sea'], level(band(noise(1.3), 420, 2600) * np.where(u < .42, (u / .42) ** 2.2, np.exp(-(u - .42) * 5)), -34), 62.18, 1)   # up through the surface, about 62.6

# ---------- pings: a struck glass a long way down
def ping(t, f, loud, pan=0.0, long=1.9):
    n = int(long * 1.6 * SR); u = np.arange(n) / SR; s = sum(g * np.sin(2 * np.pi * f * h * u * (1 - .004 * np.minimum(u, 1.6))) * np.exp(-u * d / long) for h, g, d in ((1, 1, 3.4), (2.005, .26, 5), (2.76, .13, 8), (4.07, .05, 13))) * np.minimum(1, u / .012) * np.minimum(1, (n / SR - u) / .2)
    for j, g in enumerate((1, .3, .1)): put(bus['pings'], s, t + j * .33, db(loud) * g, pan * (1 - 1.6 * (j % 2)))
ping(a['to'], 330, -27)
for r, f in zip(C['rings'], (300, 337, 356, 317, 400, 420, 378, 330)): ping(r['at'] + (.05 if r['col'] != 'parent' else .45), f, -31 if r['col'] != 'parent' else -28, (r['x'] - 480) / 900)
ping(C['hand']['press'] + .06, 640, -30, .1, 1.5)

mix = sum(bus.values()); mix[-int(.02 * SR):] *= np.linspace(1, 0, int(.02 * SR))[:, None]; sf.write(OUT, mix, SR, subtype='PCM_24')

# ---------- the proof
print('peak %.1f dBFS' % (20 * np.log10(np.abs(mix).max())))
seg = lambda s, a, b: 20 * np.log10(rms(s[int(a * SR):int(b * SR)]))
print('%-26s' % 'section' + ''.join('%8s' % k for k in bus) + '     mix')
for name, a, b in (('1 shark', 0, 7.5), ('2 the eye', 7.5, 13.8), ('3 animals', 13.8, 20), ('4 why', 20, 23.8), ('5 arrows', 24.3, 31.5), ('silence 32.1 to 32.8', 32.2, 32.78), ('Yes.', 35.3, 36.1), ('silence 36.1 to 37.2', 36.15, 37.18), ('7 the blank page', 39.6, 41.6), ('9 sinking', 45, 54), ('9 at the light', 56, 58.5), ('10 the rise', 59.2, 63.8), ('11 the map', 63.8, 76), ('12 the phone', 76.6, 79.3), ('13 again', 81, 84)):
    print('%-26s' % name + ''.join('%8.1f' % max(-99, seg(s, a, b)) for s in bus.values()) + '%8.1f' % seg(mix, a, b))
bed = mix - bus['voice']; on = said > 0
for name in C['voice']: i = int(C['voice'][name] * SR); j = i + int(np.argmin(said[i:])); print(f"{name}: voice over everything else {20 * np.log10(rms(bus['voice'][i:j]) / rms(bed[i:j])):.1f} dB", end='   ')
print('\nlast music box note at %.2f s, silent after %.2f s' % (times[-1], np.flatnonzero(np.abs(bus['box']).max(1) > db(-70))[-1] / SR))
