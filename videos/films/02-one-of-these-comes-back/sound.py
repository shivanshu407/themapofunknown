#!/usr/bin/env python3
"""The whole sound of the film, 48 kHz stereo, from the same cues as the picture.   ~/tts/bin/python sound.py
Reads <scratch>/voice and <scratch>/sim, writes <scratch>/mix.wav and prints a table of what is where.
One piano: forwards when things fall apart, backwards when they come together. Dry sand under the grains. Nothing else sings."""
import json, os, pathlib, subprocess, sys
import mido, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, fftconvolve

HERE = pathlib.Path(__file__).resolve().parent; TMP = pathlib.Path(os.environ.get('SCRATCH', '/tmp/films/02')); SR = 48000
cues = json.loads(subprocess.run(['node', '--no-warnings', '--input-type=module', '-e', f"import * as c from '{HERE.as_uri()}/cues.js'; console.log(JSON.stringify(c))"], capture_output=True, text=True, check=True).stdout)
T, VOICE, RUNS, END = cues['T'], cues['VOICE'], cues['RUNS'], cues['END']; sim = json.loads((TMP / 'sim/runs.json').read_text())
N = int(END * SR); rnd = np.random.default_rng(23); db = lambda x: 10 ** (x / 20); at = lambda s: int(round(s * SR))
bus = {k: np.zeros((N, 2)) for k in ('voice', 'piano', 'sand', 'small')}

def put(name, x, t, gain=1.0, pan=0.0):
    """Lays x (mono or stereo) on a bus at second t. pan: -1 is hard left, 1 hard right."""
    if x.ndim == 1: x = np.stack([x, x], 1)
    l, r = np.cos((pan + 1) * np.pi / 4) * 2 ** 0.5, np.sin((pan + 1) * np.pi / 4) * 2 ** 0.5
    if abs(pan) == 1: x = x.mean(1, keepdims=True).repeat(2, 1)
    i = at(t); a, b = max(0, i), min(N, i + len(x))
    if b > a: bus[name][a:b] += x[a - i:b - i] * gain * np.array([l, r]) / (1 if abs(pan) < 1 else 2 ** 0.5)

def gate(names, a, b, down=0.008, up=0.008):
    """Nothing at all on these buses between a and b."""
    e = np.interp(np.arange(N) / SR, [a - down, a, b, b + up], [1, 0, 0, 1])[:, None]
    for n in names: bus[n] *= e

band = lambda x, lo, hi, n=4: sosfilt(butter(n, [lo, hi], 'bandpass', fs=SR, output='sos'), x, axis=0)
low = lambda x, f, n=2: sosfilt(butter(n, f, 'lowpass', fs=SR, output='sos'), x, axis=0)
def room(x, seconds=0.28, wet=0.16):
    """A small, dull room."""
    if x.ndim == 1: x = np.stack([x, x], 1)
    n = int(seconds * SR); ir = low(rnd.standard_normal((n, 2)), 3800) * np.exp(-np.arange(n) / SR * 6.9 / seconds)[:, None]; ir[:int(.004 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
    y = np.concatenate([x, np.zeros((n, 2))]); return y + wet * np.stack([fftconvolve(x[:, c], ir[:, c])[:len(y)] if len(x) + n - 1 >= len(y) else np.pad(fftconvolve(x[:, c], ir[:, c]), (0, len(y) - len(x) - n + 1)) for c in (0, 1)], 1)

# ---------- voice ----------
for line in json.loads((TMP / 'voice/timings.json').read_text()):
    s, sr = sf.read(TMP / f"voice/{line['id']}.wav"); s = resample_poly(s, SR, sr); s = sosfilt(butter(2, 75, 'highpass', fs=SR, output='sos'), s)
    e = np.sqrt(np.convolve(s ** 2, np.ones(2400) / 2400, 'same')); s *= db(-20) / np.sqrt((s[e > e.max() * 0.15] ** 2).mean())   # every line equally loud while it speaks
    e = np.sqrt(np.maximum(sosfiltfilt(butter(1, 25, 'lowpass', fs=SR, output='sos'), s ** 2), 1e-12)); s *= np.minimum(1, (db(-19) / e) ** 0.6)                                              # and its loudest syllables held back a little
    put('voice', s, VOICE[line['id']])

# ---------- piano ----------
NOTES = [38, 45, 50, 54, 57, 62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86]   # D2 A2 D3 F#3 A3 D4 E4 F#4 A4 B4 D5 E5 F#5 A5 B5 D6
def play(chords, seconds=6.0):
    """Every chord [(notes, velocity)] played alone by the General MIDI piano, cut into pieces that start on the hammer."""
    m = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.Message('program_change', program=0)); wait = 480
    for notes, v in chords:
        for j, k in enumerate(notes): tr.append(mido.Message('note_on', note=k, velocity=v, time=wait if j == 0 else 0))
        for j, k in enumerate(notes): tr.append(mido.Message('note_off', note=k, time=int((seconds - 1) * 960) if j == 0 else 0))
        wait = 960
    m.save(TMP / 'notes.mid')
    subprocess.run(['fluidsynth', '-ni', '-R', '0', '-C', '0', '-g', '0.8', '-r', str(SR), '-F', str(TMP / 'notes.wav'), '/usr/share/sounds/sf2/FluidR3_GM.sf2', str(TMP / 'notes.mid')], check=True, capture_output=True)
    x, _ = sf.read(TMP / 'notes.wav'); out = []
    for i in range(len(chords)):
        p = x[int((0.5 + i * seconds) * SR):int((0.5 + (i + 1) * seconds) * SR) - 2400].copy(); on = np.argmax(np.abs(p).max(1) > np.abs(p).max() * 0.02); p = p[max(0, on - 48):]; p[-4800:] *= np.linspace(1, 0, 4800)[:, None]; out.append(p)
    return out
vel = [round(70 - 25 * i / 15) for i in range(16)]
got = play([([k], v) for k, v in zip(NOTES, vel)] + [(NOTES[:6], 80)] + [([k], 30) for k in NOTES] + [([66], 40), ([57], 62)])
keys, CHORD, soft, (KEY, LAST) = got[:16], got[16], got[17:33], got[33:]
def back(p, seconds=1.6):
    """The note tail first: it swells into its own hammer and stops."""
    q = p[:int(seconds * SR)].copy(); f = int(0.5 * SR); q[-f:] *= np.linspace(1, 0, f)[:, None] ** 2; q = q[::-1]; q[-190:] *= np.linspace(1, 0, 190)[:, None]; return q
BIG = [20, 42, 63, 84, 107, 128, 149, 175, 197, 223, 251, 286, 322, 363, 417, 503]; SMALL = [10, 24, 37, 48, 61, 75, 89, 102, 116, 131, 152, 169, 186, 211, 236, 280]
def when(run, step):
    """The second at which a run is `step` steps from the whole egg."""
    for a, b, p, q in run:
        if min(p, q) <= step <= max(p, q): return a + (b - a) * (step - p) / (q - p)
def forwards(run, steps, notes, gain, pan=0.0, late=0.0):
    for s, k in zip(steps, notes):
        t = when(run, s)
        if t is not None: put('piano', keys[k], t + late, db(gain), pan)
def backwards(run, steps, notes, gain, pan=0.0, since=0.0):
    for s, k in zip(steps, notes):
        t = when(run, s)
        if t is None: continue
        q = back(keys[k]); t0 = t - len(q) / SR
        if t0 < since: q = q[at(since - t0):].copy(); n = min(len(q), 1200); q[:n] *= np.linspace(0, 1, n)[:, None]; t0 = since
        put('piano', q, t0, db(gain), pan)

backwards(RUNS['big'][:1], BIG, range(16), -2)
put('piano', CHORD, T['whole'], db(-4))
out_big = [[a, b, -p, -q] for a, b, p, q in RUNS['big'][1:]]
gate(['piano'], T['burst'] - 0.02, T['burst'] - 0.01, 0.12, 0.004)                                      # the chord is let go just before the egg bursts
forwards(out_big, BIG, range(16), 0)
gate(['piano'], T['two'] + 0.25, T['twoBurst'] - 0.02, 0.25)
for pan, late in ((-0.75, 0), (0.75, 0.011)): forwards(RUNS['out'], SMALL, range(16), -8, pan, late)
gate(['piano'], 9.6, 14, 1.2)
# The right ear hears the egg come home, never before it can be seen.
backwards(RUNS['back'], SMALL, range(16), -1, 1, since=T['rightEar']); put('piano', CHORD, T['home'], db(-3.5), 0.7)
gate(['piano'], T['wall'] - 0.05, T['wall'] - 0.01, 0.5, 0.004)
Z = [1 - (1 - u ** 1.3) ** 3 for u in np.linspace(0, 1, 400)]                                             # a soft key for each tile as the view opens
for i in range(101):
    u = np.interp((i + rnd.random()) / 101, Z, np.linspace(0, 1, 400)); put('piano', soft[rnd.integers(3, 16)], T['wall'] + 0.04 + u * (T['wallStill'] - T['wall']) * 1.15, db(-6 + rnd.uniform(-3, 2)), rnd.uniform(-0.8, 0.8))
gate(['piano'], T['drop'] + 0.1, T['breaks'] - 0.02, 0.6)
forwards(RUNS['breaks'], SMALL[:4], range(4), -3); forwards(RUNS['tomorrow'], SMALL[4:12], range(4, 12), -4)
gate(['piano'], 43.8, T['yesterdayRuns'] - 0.01, 0.8)
counted = [[a, b, 60, 380] for a, b, p, q in RUNS['counted']]; forwards(counted, SMALL[4:12], range(4, 12), -4)
gate(['piano'], T['hush'], T['wasnt'], 0.5)
backwards(RUNS['real'], SMALL[:4], range(4), -2, since=T['trueStarts'] - 0.05); put('piano', CHORD, T['trueEnds'], db(-6))
gate(['piano'], 53.2, 54.0, 1.6)
put('piano', KEY, T['site'] + 0.02, db(0)); put('piano', LAST, VOICE['v24'] + 0.1, db(1))
bus['piano'] = room(bus['piano'], 0.45, 0.10)[:N]
rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
LINES = [(k, VOICE[k], VOICE[k] + l['seconds']) for l in json.loads((TMP / 'voice/timings.json').read_text()) for k in [l['id']]]
for k, a, b in LINES:                                                                                     # where the piano would come closer than 11 dB to the voice it gives way
    over = rms(bus['piano'][at(a):at(b)]) - rms(bus['voice'][at(a):at(b)]) + 11
    if over > 0: bus['piano'] *= db(-over * np.interp(np.arange(N) / SR, [a - 0.12, a + 0.02, b, b + 0.3], [0, 1, 1, 0]))[:, None]

# ---------- sand ----------
def sand(n):
    """Many tiny dry hits over a breath of noise, 2 to 7 kHz, as loud as 1."""
    hits = (rnd.random(n) < 5200 / SR) * rnd.standard_normal(n) * 3; x = band(0.7 * rnd.standard_normal(n) + hits, 2000, 7000); return x / np.sqrt((x ** 2).mean())
SAND, FAST = db(-46), None
def speed(name, scale): r = sim[name]; return np.array(r['speed']) * scale, r['first'] / cues['FPS']
FAST = 5.0                                                                                                # pixels a frame at which the sand is at its full, still small, level
def grains(name, scale, pan=0.0, gain=0.0, a=None, b=None):
    v, t0 = speed(name, scale); n = int(len(v) / 60 * SR); e = np.interp(np.arange(n) / SR, np.arange(len(v)) / 60 + 1 / 120, np.clip(v / FAST, 0, 1.6) ** 0.7)
    e = np.convolve(np.pad(e, 240, 'edge'), np.ones(480) / 480, 'same')[240:-240]; e[-240:] *= np.linspace(1, 0, 240); put('sand', sand(n) * e, t0, SAND * db(gain), pan)
grains('big', 1.0547); grains('out', 0.9375, -0.5, -3); grains('out', 0.9375, 0.5, -3)
v, t0 = speed('bottom', 0.9375); w, _ = speed('top', 0.9375); sim['both'] = {'speed': list((v + w) / 2 / 0.9375), 'first': sim['top']['first']}
grains('both', 0.9375, -1, 9); grains('both', 0.9375, 1, 9)      # nobody speaks here, so the sand may be heard
n = at(T['rewind'] - T['sandIn'] + 0.02); e = np.linspace(0, 1, n) ** 2 * (np.clip(v[2] / FAST, 0, 1.6) ** 0.7)                 # it stirs before it moves, the same on both sides
for pan in (-1, 1): put('sand', sand(n) * e, T['sandIn'], SAND * db(9), pan)
for name in ('breaks', 'tomorrow', 'counted', 'real'): grains(name, 0.532, 0, 4)
def swell(a, b, peak):  # reversed sand: it breathes in and stops
    n = at(b - a); put('sand', sand(n) * np.linspace(0, 1, n) ** 3, a, SAND * db(peak))
swell(T['swing'] - 0.10, T['swing'] + 0.35, 13)
n = at(0.4); put('sand', sand(n) * np.interp(np.arange(n) / SR, [0, 0.12, 0.35, 0.4], [0, 1, 0.1, 0]), T['drop'], SAND * db(5))     # the tiles fall
for a, b in ((T['letGo'], T['stopped'] - 0.02), (T['nudge'], T['result'] - 0.01)):                          # the box on the site, three times as fast as it runs there
    n = at(b - a); put('sand', sand(n) * np.interp(np.arange(n) / SR, [0, 0.02, 0.25, b - a - 0.006, b - a], [0, 1.25, 1, 1, 0]), a, SAND * db(2))

# ---------- small sounds ----------
def wood(f, long=0.05, gain=1.0):
    """A dry knock on wood: a few partials that do not fit each other, and the hit itself."""
    t = np.arange(int(0.22 * SR)) / SR; x = sum(a * np.sin(2 * np.pi * f * r * t + p) * np.exp(-t / (long * d)) for r, a, d, p in ((1, 1, 1, 0), (2.57, .5, .55, 1), (4.31, .22, .35, 2), (6.9, .1, .2, 0)))
    x += 0.5 * band(rnd.standard_normal(len(t)), 900, 4200, 2) * np.exp(-t / 0.004); x[:24] *= np.linspace(0, 1, 24); return x * gain
def tick(f):
    """4 ms of noise and a short sine: a dry click with a pitch."""
    t = np.arange(int(0.12 * SR)) / SR; x = 0.5 * np.sin(2 * np.pi * f * t) * np.exp(-t / 0.022) + 0.12 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.010)
    k = int(0.004 * SR); x[:k] += 0.55 * band(rnd.standard_normal(k + 400), 1500, 8000, 2)[400:] * np.hanning(k); x[:12] *= np.linspace(0, 1, 12); x[-960:] *= np.linspace(1, 0, 960); return x
put('small', room(wood(430)), T['two'], db(-17))
for i, c in enumerate(T['clicks']): put('small', room(tick(520 * 2 ** (i / 12)), 0.2, 0.12), c, db(-17))
t = np.arange(at(0.32)) / SR; thud = np.sin(2 * np.pi * (70 * t + 22 * 0.03 * (1 - np.exp(-t / 0.03)))) * np.exp(-t / 0.085) + 0.25 * np.sin(2 * np.pi * 143 * t) * np.exp(-t / 0.05) + 0.12 * low(rnd.standard_normal(len(t)), 700) * np.exp(-t / 0.02)
thud *= np.interp(t, [0, 0.003, 0.25, 0.32], [0, 1, 0.5, 0]); put('small', room(thud, 0.25, 0.1), T['moved'] + 0.02, db(-12))
put('small', room(wood(610, 0.04)), 32.40, db(-19))
n = at(0.15); x = band(rnd.standard_normal(n), 700, 4200, 2) * (0.75 + 0.25 * low(rnd.standard_normal(n), 60) / 0.05).clip(0.2, 1.4); x *= np.interp(np.arange(n) / SR, [0, 0.015, 0.10, 0.15], [0, 1, 0.8, 0]); put('small', room(x / np.abs(x).max(), 0.2, 0.1), T['struck'], db(-13))   # one stroke of a thick pen
t = np.arange(at(T['droneCut'] - T['line'])) / SR; e = np.clip(t / 4, 0, 1) ** 1.6; e[-720:] *= np.linspace(1, 0, 720)          # low D. The upper partials let a telephone hear it
d = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in ((36.7, .8, 0), (73.4, 1, 1), (73.62, .35, 2), (146.8, .30, 0), (147.1, .16, 1), (220.2, .11, 2), (293.7, .05, 0))); put('small', d * e, T['line'], db(-32))
for c in (T['letGo'], T['nudge']):  # a fingertip on glass
    t = np.arange(at(0.09)) / SR; x = np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.013) + 0.4 * band(rnd.standard_normal(len(t)), 500, 2600, 2) * np.exp(-t / 0.005); x[:20] *= np.linspace(0, 1, 20); put('small', room(x, 0.2, 0.15), c, db(-15))
n = at(END - T['site']); x = low(rnd.standard_normal((n, 2)), 500, 1); x = sosfilt(butter(2, 90, 'highpass', fs=SR, output='sos'), x, axis=0); x /= np.sqrt((x ** 2).mean())                         # room tone
put('small', x * np.interp(np.arange(n) / SR, [0, 0.4, n / SR - 0.35, n / SR], [0, 1, 1, 0])[:, None], T['site'], db(-62))

# ---------- the true silences, and the sum ----------
SILENT = [(T['bet'], T['sandIn']), (T['hush'], T['wasnt']), (T['droneCut'], T['site'])]
for a, b in SILENT: gate(['piano', 'sand', 'small'], a, b); gate(['voice'], a, b, 0.004, 0.0)
mix = sum(bus.values()); mix[:120] *= np.linspace(0, 1, 120)[:, None]; mix[-480:] *= np.linspace(1, 0, 480)[:, None]
sf.write(TMP / 'mix.wav', mix, SR, subtype='FLOAT')
for k, x in bus.items(): sf.write(TMP / f'bus-{k}.wav', x, SR, subtype='FLOAT')

# ---------- proof, since nobody is listening ----------
print('voice line   voice    piano   sand    small   voice over the rest')
for k, t, stop in LINES:
    a, b = at(t), at(stop); rest = bus['piano'] + bus['sand'] + bus['small']; r = [rms(bus[n][a:b]) for n in bus]; print(f"{k:>4} {t:6.2f}  " + ' '.join(f'{x:7.1f}' if x > -150 else '      -' for x in r) + f"   {r[0] - rms(rest[a:b]):6.1f} dB")
for a, b in SILENT: print(f'silence {a:.2f} to {b:.2f}: peak {np.abs(mix[at(a):at(b)]).max():.6f}')
print('peak', round(float(np.abs(mix).max()), 3), ' left/right of the sand, 24.2 to 29.15:', *(round(rms(bus['sand'][at(24.2):at(29.15), c]), 2) for c in (0, 1)), ' piano before 29.15:', round(rms(bus['piano'][at(T['bet']):at(29.15)]), 1))
