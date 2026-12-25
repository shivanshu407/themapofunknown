#!/usr/bin/env python3
"""All the sound of film 06, from the times in cues.json.
  ~/tts/bin/python videos/films/06-weigh-it/sound.py <voice folder> mix.wav      needs fluidsynth, FluidR3_GM.sf2, mido, numpy, scipy, soundfile

Four open strings of a cello are held from before the first frame to after the last. Everything that happens to them, going, coming
back, sliding, is done to a string that is already sounding, so a cut in the picture is a cut in the sound. After videos/kit/weigh-it/drone.py."""
import json, pathlib, subprocess, sys, tempfile
import mido, numpy as np, soundfile as sf
from scipy.ndimage import maximum_filter1d
from scipy.signal import butter, fftconvolve, resample_poly, sosfiltfilt

HERE = pathlib.Path(__file__).parent; cue = json.loads((HERE / 'cues.json').read_text()); SR, PRE, END = 48000, 4.0, cue['length']
N = int((PRE + END + 1) * SR); T = np.arange(N) / SR - PRE; rng = np.random.default_rng(6); db = lambda x: 10 ** (x / 20)      # T: film time of every sample
C2, G2, D3, A3 = 36, 43, 50, 57
rms = lambda a, t0, t1: float(np.sqrt(np.mean(a[(T >= t0) & (T < t1)] ** 2)))

def play(events):
    """Notes and bends as [film time, message], through the sound font, dry."""
    m = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); m.tracks.append(tr); last = 0          # 960 ticks a second
    for t, x in sorted(events, key=lambda e: e[0]): k = int(round((t + PRE) * 960)); tr.append(x.copy(time=k - last)); last = k
    with tempfile.TemporaryDirectory() as d:
        m.save(d + '/a.mid'); subprocess.run(['fluidsynth', '-ni', '-g', '0.6', '-R', '0', '-C', '0', '-F', d + '/a.wav', '-r', str(SR), '/usr/share/sounds/sf2/FluidR3_GM.sf2', d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        a, _ = sf.read(d + '/a.wav')
    a = a.mean(1); return np.pad(a, (0, max(0, N - len(a))))[:N]
def setup(prog): return [(-PRE, mido.Message('program_change', program=prog))] + [(-PRE, mido.Message('control_change', control=c, value=v)) for c, v in ((101, 0), (100, 0), (6, 12), (38, 0), (7, 110), (11, 110))]      # bends reach twelve semitones
def bends(path):
    """path: [time, semitones] corners, eased between."""
    out = []
    for (a, x), (b, y) in zip(path, path[1:]):
        for k in np.linspace(0, 1, max(2, int((b - a) * 60))): out.append((a + (b - a) * k, mido.Message('pitchwheel', pitch=int(np.clip((x + (y - x) * (k * k * (3 - 2 * k))) / 12 * 8191, -8191, 8191)))))
    return out
def string(prog, note, path=()):
    a = play(setup(prog) + [(-PRE, mido.Message('note_on', note=note, velocity=84)), (END + .9, mido.Message('note_off', note=note))] + bends(path)); return a / rms(a, 11, 14)
def level(points):
    """A gain curve from [time, dB]. -120 is silence. Straight lines in dB."""
    t, d = zip(*points); g = db(np.interp(T, t, d)); return np.where(g < db(-100), 0, g)
def breath(rate, phase): return db(.7 * np.sin(2 * np.pi * rate * T + phase))                              # a hand is never perfectly even

go, real, way, halo, edge, whole = cue['letGo'], cue['real'], cue['wayIn'][0], cue['tap'], cue['edge'], cue['whole']; OFF = -120
s0, s1, s2, s3 = cue['slide']; slide = lambda up: [(1.8, 0), (10.35, up), (10.5, up), (10.52, 0)]
cut = lambda t: [(t - .012, OFF), (t + .012, 0)]                                                              # in at once, without a click
low = [(-PRE, 0), (go, 0), (go + .06, OFF)] + cut(real) + [(way, 0), (way + .18, OFF), (halo, OFF), (halo + .02, -34), (halo + .75, 0), (edge, 0), (edge + .1, -9), (whole - .05, -9), (whole, 0), (END + 1, 0)]
up = lambda end, quiet: [(-PRE, 0), (4, -1), (10.35, end), (10.5, OFF)] + cut(real) + [(way, 0), (way + .22, OFF)] + quiet + [(edge, 0), (edge + .16, OFF), (whole - .012, OFF), (whole + .012, 0), (END + 1, 0)]
back = lambda t: [(halo + t, OFF), (halo + t + .02, -30), (halo + t + .5, 0)]
bow = string(42, C2, [(s0, 0), (s1, -2), (s2, -2), (s3, 0)]) * .62 + string(43, C2, [(s0, 0), (s1, -2), (s2, -2), (s3, 0)]) * .62
strings = [                                                                                                   # sound, level through the film, weight, place from left to right
    (bow, level(low) * breath(.13, 0), 1.0, .50),
    (string(42, G2, slide(1)), level(up(-17, back(.25))) * breath(.11, 1), .72, .40),
    (string(42, D3, slide(3)), level(up(-17, [(way + .24, OFF), (way + .25, -40), (way + .7, -8), (halo, -8), (halo + .6, 0)])) * breath(.17, 2), .60, .58),
    (string(42, A3, slide(7)), level(up(-17, back(.4))) * breath(.09, 3), .50, .64),
]
dry = np.zeros((N, 2))
for a, g, w, p in strings: dry += (a * g * w)[:, None] * np.sqrt([1 - p, p]) * np.sqrt(2)
four = np.sqrt((dry[(T > 11) & (T < 14)] ** 2).mean()); dry *= db(-26) / four                                # all four: -26 dB

def add(bus, t, a, gain, pan=.5):
    i = int(round((t + PRE) * SR)); n = min(len(a), N - i); bus[i:i + n] += (a[:n] * gain)[:, None] * np.sqrt([1 - pan, pan]) * np.sqrt(2)
def plucks(notes): return play(setup(45) + [e for t, n, v in notes for e in ((t, mido.Message('note_on', note=n, velocity=v)), (t + 1.6, mido.Message('note_off', note=n)))])
p0 = plucks([(go, C2, 120)]); dry += (p0 / np.abs(p0).max() * db(-8))[:, None]                               # the bottom string goes
ideas = plucks([(t, n, 88) for t, n in zip(cue['pluck'], (62, 64, 57))]); dry += (ideas / np.abs(ideas).max() * db(-23))[:, None]

k = np.arange(int(.004 * SR)) / SR; click = np.zeros((N, 2)); a, b = cue['points']                              # 43 points light up, from the core outwards
for i in range(43):
    f = 2000 + 1400 * i / 42; h = sosfiltfilt(butter(2, [f * .8, f * 1.25], 'band', fs=SR, output='sos'), rng.normal(0, 1, 4096))[1000:1000 + len(k)] * np.exp(-k / .0014) * np.minimum(1, k / .0002)
    add(click, a + (b - a) * i / 42, h / np.sqrt((h ** 2).mean()), db(-30), .46 + .16 * i / 42)
def wood(f, gain):                                                                                             # a small block of wood: three partials and the touch itself
    u = np.arange(int(.07 * SR)) / SR; h = np.exp(-u / .007) * np.sin(2 * np.pi * f * u) + .4 * np.exp(-u / .004) * np.sin(2 * np.pi * f * 2.57 * u) + .5 * np.exp(-u / .018) * np.sin(2 * np.pi * f * .43 * u) + .35 * np.exp(-u / .0025) * rng.normal(0, 1, len(u))
    return h * np.minimum(1, u / .0004) / np.abs(h).max() * gain
ticks = np.zeros((N, 2)); lo, hi = cue['stars']; x = np.linspace(0, 1, 4001); weight = lo + (hi - lo) * x * x * (3 - 2 * x)
for v in range(20, 96, 5):
    q = np.interp(v, weight, x); d, e = cue['drag'], cue['back']; pan = .4 + .25 * (v - lo) / (hi - lo)
    add(ticks, d[0] + (d[1] - d[0]) * q, wood(1150 * db(.12 * (v - lo) / 5), 1), db(-25), pan); add(ticks, e[1] - (e[1] - e[0]) * q, wood(1150, 1), db(-36), pan)
add(ticks, cue['tap'], wood(620, 1), db(-26), .45)                                                             # the switch

# One small dark room for everything but the voice.
u = np.arange(int(1.6 * SR)) / SR; room = np.stack([sosfiltfilt(butter(1, [140, 3200], 'band', fs=SR, output='sos'), rng.normal(0, 1, len(u))) for _ in range(2)], 1) * (np.exp(-u / .26) * np.minimum(1, u / .012))[:, None]; room /= np.sqrt((room ** 2).sum(0))
wet = lambda bus, g: np.stack([fftconvolve(bus[:, c], np.pad(room[:, c], (int(.011 * SR), 0)))[:N] for c in (0, 1)], 1) * g
beds = dry * .94 + wet(dry, .24) + click + wet(click, .35) + ticks + wet(ticks, .3)

voice = np.zeros((N, 2)); said = json.loads((pathlib.Path(sys.argv[1]) / 'timings.json').read_text())
for line in said:
    s, sr = sf.read(pathlib.Path(sys.argv[1]) / (line['id'] + '.wav')); s = resample_poly(s, SR, sr); f = int(.004 * SR); s[:f] *= np.linspace(0, 1, f)
    add(voice, cue['voice'][line['id']], sosfiltfilt(butter(1, 60, 'high', fs=SR, output='sos'), s), 1)
speaking = np.convolve(np.abs(voice[:, 0]) > .02, np.ones(2400), 'same') > 0; voice *= db(-15) / np.sqrt((voice[speaking] ** 2).mean())      # 11 dB over the four strings
loud = np.convolve(maximum_filter1d(np.abs(voice[:, 0]), int(.012 * SR)), np.hanning(961) / np.hanning(961).sum(), 'same'); voice *= np.minimum(1, (.45 / np.maximum(loud, 1e-6)) ** .6)[:, None]; voice *= db(-15) / np.sqrt((voice[speaking] ** 2).mean())      # hard consonants held back a little, so that the limiter has less to do

# The end runs into the beginning: the last half second passes over to what was sounding just before frame one.
mix = beds + voice; i0, i1, f = int(PRE * SR), int((PRE + END) * SR), int(.5 * SR); w = np.linspace(0, 1, f)[:, None]
mix[i1 - f:i1] = mix[i1 - f:i1] * np.cos(w * np.pi / 2) + beds[i0 - f:i0] * np.sin(w * np.pi / 2); out = mix[i0:i1]
sf.write(sys.argv[2], out, SR, subtype='FLOAT'); sf.write(pathlib.Path(sys.argv[2]).with_suffix('.beds.wav'), beds[i0:i1], SR, subtype='FLOAT')

d = lambda a: 20 * np.log10(np.sqrt((a ** 2).mean()) + 1e-12); at = lambda a, t0, t1: a[int(t0 * SR):int(t1 * SR)]; B = beds[i0:i1]
for name, t0, t1 in (('four strings', 0, 1.6), ('let go', 2.5, 5), ('let go, late', 8, 10.4), ('cut', 10.45, 10.6), ('all four', 10.62, 13), ('one D', 16, 22), ('swell', 30.9, 31.6), ('with the halo', 32, 39), ('the C alone', 40, 45), ('misread', 54.3, 55.5), ('all four', 57, 60)): print(f'{name:14s} {t0:5.2f} to {t1:5.2f}: bed {d(at(B, t0, t1)):6.1f} dB')
def tone(t0, t1, f0): s = at(B, t0, t1).mean(1) * np.hanning(int(t1 * SR) - int(t0 * SR)); F = np.abs(np.fft.rfft(s)) / len(s); q = np.fft.rfftfreq(len(s), 1 / SR); k = (q > f0 * .97) & (q < f0 * 1.03); return 20 * np.log10(F[k].max() + 1e-12), q[k][F[k].argmax()]
for t0, t1 in ((.2, 1.5), (3, 5), (6, 8), (11, 13), (18, 21), (31.7, 33.7), (41, 44)): print('energy near 65.4 Hz, %5.1f to %5.1f: %6.1f dB' % (t0, t1, tone(t0, t1, 65.4)[0]))
print('the C at 54.4 to 55.5 sounds at %.1f Hz, at 57 to 59 at %.1f Hz' % (tone(54.4, 55.5, 58.3)[1], tone(57, 59, 65.4)[1]))
j = np.abs(np.diff(out, axis=0)).max(1); print('voice against the four strings: %+.1f dB' % (d(voice[speaking]) - d(at(B, 34, 39)))); print('peak %.2f; largest step between samples %.3f at %.2f s; step over the join %.4f' % (np.abs(out).max(), j.max(), j.argmax() / SR, np.abs(out[0] - out[-1]).max()))
