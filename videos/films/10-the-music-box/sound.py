#!/usr/bin/env python3
"""The mix of film 10. The tune is videos/kit/music-box/music-box.mid, played note for note; everything here is how it is played.

  python sound.py <scratch folder> out.wav        needs fluidsynth, FluidR3_GM.sf2, numpy, scipy, soundfile, mido

Each part is played alone and dry, set to a level by measuring it, and put into one large quiet room. Then the sound follows the
picture: it sinks away as the string leaves the water, there is only the sea while Atoms goes down, and on 48.24 the chord opens.
"""
import json, pathlib, subprocess, sys
import mido, numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, lfilter, sosfilt, sosfiltfilt

HERE = pathlib.Path(__file__).resolve().parent; KIT = HERE.parents[1] / 'kit/music-box'
TMP, OUT = pathlib.Path(sys.argv[1]), sys.argv[2]
SR, LEN = 48000, 60.0; N = int(SR * LEN); T = np.arange(N) / SR
NOTE = 48.24                                                        # when the missing D sounds
notes = json.load(open(KIT / 'notes.json'))['notes']
db = lambda x: 10 ** (np.asarray(x, float) / 20)
curve = lambda *p: np.interp(T, [a for a, _ in p], [b for _, b in p])[:, None]      # straight lines between (time, value) points

# ---------- measuring: loudness as people hear it (ITU-R BS.1770), over 0.4 s
def loudness(x, win=.4, hop=.1):
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=0)
    y = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y, axis=0)
    c = np.vstack([np.zeros((1, 2)), np.cumsum(y ** 2, axis=0)]); w, h = int(win * SR), int(hop * SR)
    a = np.arange(0, len(x) - w + 1, h); return a / SR, -.691 + 10 * np.log10(((c[a + w] - c[a]) / w).sum(1) + 1e-12)
def at_notes(x, times, span=.5):
    t, l = loudness(x, .2, .02); return np.array([l[(t >= s - .02) & (t < s + span - .2)].max() for s in times])
def over(x, a, b): t, l = loudness(x[int(a * SR):int(b * SR)]); return 10 * np.log10(np.mean(10 ** (l / 10)))

# ---------- the parts, played alone, with no room of their own
PARTS = {'comb': [0], 'vibes': [1], 'glass': [2], 'slide': [3, 10], 'piano': [4], 'bells': [5], 'cello': [8], 'strings': [6], 'choir': [7]}
def fluid(mid, name):
    mid.save(TMP / f'{name}.mid')
    subprocess.run(['fluidsynth', '-ni', '-R', '0', '-C', '0', '-g', '0.35', '-O', 'float', '-F', TMP / f'{name}.wav', '-r', str(SR), '/usr/share/sounds/sf2/FluidR3_GM.sf2', TMP / f'{name}.mid'], check=True, capture_output=True)
    return sf.read(TMP / f'{name}.wav')[0]
def late(program):                                                  # the sampled music box ticks first and rings up to 0.08 s later: how much later, for each key
    mid, t, keys = mido.MidiFile(ticks_per_beat=500), mido.MidiTrack(), range(50, 100); mid.tracks.append(t); t.append(mido.Message('program_change', program=program))
    for k in keys: t.append(mido.Message('note_on', note=k, velocity=90, time=0)); t.append(mido.Message('note_off', note=k, velocity=0, time=1000))
    x = np.abs(fluid(mid, 'late')).max(1); out = {}
    for i, k in enumerate(keys): e = x[i * SR:i * SR + SR // 4]; out[k] = np.argmax(e > .5 * e.max()) / SR
    return out
def play(name, channels):
    mid, tick, events, now = mido.MidiFile(KIT / 'music-box.mid'), .72 / 480, [], 0
    early = late(10) if name == 'comb' else {}                      # so its keys are pressed that much sooner, and the ring falls on the beat
    for i, m in enumerate(mid.tracks[0]):
        now += m.time
        if m.is_meta or m.channel in channels:
            if m.type == 'control_change' and m.control in (91, 93): m = m.copy(value=0)
            events.append((max(0, now - round(early.get(getattr(m, 'note', None), 0) / tick)), i, m))
    track, now = mido.MidiTrack(), 0
    for t, _, m in sorted(events, key=lambda e: e[:2]): track.append(m.copy(time=t - now)); now = t
    mid.tracks[0] = track; x = fluid(mid, f'part-{name}'); return np.pad(x, ((0, max(0, N - len(x))), (0, 0)))[:N]
part = {k: play(k, c) for k, c in PARTS.items()}
part['box'] = part.pop('comb') + part.pop('vibes')
hz = lambda midi: 440 * 2 ** ((midi - 69) / 12)

def cut(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=0)
part['box'] = part['box'] - .45 * cut(part['box'], 'highpass', 5200)             # the brightest edge of the comb, softened
part['strings'] = cut(part['strings'], 'highpass', 70) - .35 * cut(part['strings'], 'highpass', 3500)
part['bells'] = part['bells'] - .5 * cut(part['bells'], 'highpass', 4000)

deep = [n for n in notes if n['midi'] < 41]; high = [n for n in notes if n['midi'] > 41 and n['part'] != 'island']
sub = np.zeros((N, 2))                                              # a thick wire: the note, its octave and its twelfth, so a phone can play it.
for n in deep:                                                       # (the twelfth above G is a D, and there must be no D before the end, so that one has its fifteenth instead)
    u = T - n['t']; k = u >= 0; u = u[k]; f = hz(n['midi']); s = (1 - np.exp(-u / .008)) * sum(g * np.sin(2 * np.pi * f * h * (1 + 1e-4 * h * h) * u) * np.exp(-u / d) for h, g, d in ((1, 1, 2.4), (2, .62, 1.7), (3, 0 if n['midi'] == 31 else .34, 1.1), (4, .3 if n['midi'] == 31 else .12, .8), (5, .06, .45)))
    sub[k] += s[:, None]
part['wire'] = sub

# ---------- the lights that answer: when the gold reaches each one, a breath of the note of the chord nearest its height
shimmer, rnd = np.zeros((N, 2)), np.random.default_rng(66); reached = sorted(json.load(open(TMP / 'beats.json'))['answers'], key=lambda a: a['y'], reverse=True)
CHORD = [62, 66, 69, 74, 78, 81, 86]                                # D F# A, up from middle D
for i, a in enumerate(reached):
    f = hz(CHORD[min(len(CHORD) - 1, i * len(CHORD) // len(reached))]); u = T - a['t']; k = u >= 0; u = u[k]; pan = np.clip(a['x'] / 1080, .1, .9)
    s = (1 - np.exp(-u / .05)) ** 2 * np.exp(-u / 1.5) * (np.sin(2 * np.pi * f * 1.0007 * u + rnd.uniform(0, 6)) + np.sin(2 * np.pi * f * .9993 * u) + .22 * np.sin(4 * np.pi * f * u) * np.exp(-u / .5))
    shimmer[k] += s[:, None] * np.array([np.cos(pan * np.pi / 2), np.sin(pan * np.pi / 2)])
part['shimmer'] = shimmer

# ---------- levels. Each part is set by its loudness at its own notes (or while it is held), before the room is added
GOAL = {                             # LUFS, before the last gain
    'box': (np.median, lambda x: at_notes(x, [n['t'] for n in high if n['status'] == 'open']), -19.0),
    'glass': (np.median, lambda x: at_notes(x, [n['t'] for n in high if n['status'] == 'framing'], 1.2), -21.0),
    'slide': (np.median, lambda x: at_notes(x, [n['t'] for n in high if n['status'] == 'claimed'], 1.2), -18.5),
    'piano': (np.median, lambda x: at_notes(x, [n['t'] for n in deep]), -19.0),
    'wire': (np.median, lambda x: at_notes(x, [n['t'] for n in deep]), -21.0),
    'cello': (np.median, lambda x: at_notes(x, [n['t'] for n in deep], 2), -23.5),
    'bells': (np.median, lambda x: at_notes(x, [n['t'] for n in deep]), -25.0),
    'strings': (np.median, lambda x: loudness(x[int(6 * SR):int(42 * SR)])[1], -23.0),
    'choir': (np.median, lambda x: loudness(x[int(6 * SR):int(42 * SR)])[1], -31.0),
    'shimmer': (np.max, lambda x: loudness(x[int(48.5 * SR):int(51 * SR)])[1], -27.0)}
for k, (how, measure, goal) in GOAL.items(): part[k] = part[k] * db(goal - how(measure(part[k])))

# ---------- the shape of the whole
end = curve((0, 0), (55.4, 0), (57.4, -3), (59, -11), (59.95, -60), (60, -120))                                   # all of it is gone at 60
part['strings'] *= db(curve((0, 0), (33.6, 0), (34.4, -3), (38, -2.5), (41, -2), (42.1, -4), (43, 0), (48, 0), (NOTE, 0), (49.2, -1), (50.6, -4), (52.6, -7), (55, -8), (60, -10)))
part['choir'] *= db(curve((0, 0), (43, 0), (48.2, 5), (49.2, 7), (50.8, 4), (53, 0), (60, -4)))
for k, g in (('piano', 6), ('wire', 6), ('cello', 4.5), ('bells', 6)): part[k] *= db(curve((0, 3), (3.1, 3), (5.7, 0), (48, 0), (NOTE - .01, g), (52, g), (52.4, 0)))   # the D is the largest note in the film
part['bells'] *= db(curve((0, 0), (52.3, 0), (52.5, 1), (60, 1)))
part['box'] *= db(curve((0, 0), (3, 0), (3.2, 2), (5, 2), (5.6, 0), (52.3, 0), (52.5, -2), (60, -2)))          # the 13-year-old note is alone, so it may be a little nearer

# ---------- one room for everything: noise that dies away, the high part of it sooner
def room(seconds, seed):
    n = int(seconds * 1.6 * SR); u = np.arange(n) / SR; r = np.random.default_rng(seed).normal(0, 1, (n, 2)); out = np.zeros((n, 2)); last = r
    for f, k in ((250, 1.1), (1000, 1), (3000, .72), (7000, .42)):
        low = sosfiltfilt(butter(2, f, 'lowpass', fs=SR, output='sos'), r, axis=0); band = low if f == 250 else low - last; last = low
        out += band * np.exp(-6.9 * u / (seconds * k))[:, None]
    out *= (1 - np.exp(-u / .012))[:, None]; out = cut(out, 'highpass', 130); return np.vstack([np.zeros((int(.022 * SR), 2)), out / np.sqrt((out ** 2).sum(0))])
hall = room(3.0, 10)
SEND = {'box': -9, 'glass': -6, 'slide': -9, 'piano': -13, 'bells': -7, 'cello': -11, 'strings': -9, 'choir': -5, 'wire': -30, 'shimmer': -4}
dry = sum(part[k] for k in SEND); wet = sum(part[k] * db(g) for k, g in SEND.items())
music = dry + np.stack([fftconvolve(wet[:, i], hall[:, i])[:N] for i in (0, 1)], 1)

# ---------- as the string is drawn out of the water the sound goes under: the top is taken off it step by step
sink = curve((0, 0), (41.0, 0), (43.0, 3), (45.4, 4), (47.6, 4), (48.0, 0), (60, 0)); steps = [music] + [sosfiltfilt(butter(1, f, 'lowpass', fs=SR, output='sos'), music, axis=0) for f in (1800, 700, 300, 140)]
music = sum(s * np.clip(1 - np.abs(sink - i), 0, 1) for i, s in enumerate(steps)) * db(curve((0, 0), (41.4, 0), (45.8, -10), (46.6, -40), (48.1, -40), (48.2, 0), (60, 0)))

# ---------- the sea: still water, very low, and two small things that touch it
def noise(seed, f0, f1): w = np.random.default_rng(seed).normal(0, 1, (N, 2)); return cut(cut(w, 'highpass', f0), 'lowpass', f1)
sea = noise(66, 60, 380); sea *= db(-50 - over(sea, 10, 20)) * db(curve((0, 0), (40, 0), (43, 3), (46, 3), (47.4, 1), (48.1, -3), (NOTE, 0), (49.4, 5), (52, 0), (60, 0)))
sea *= 1 + .3 * np.sin(2 * np.pi * T / 7.3)[:, None]
def drop(t, f, level, fall=.09):                                    # a small bubble: a short tone that slides up a little, and a breath of spray
    u = T - t; k = (u >= 0) & (u < 1); u = u[k]; tone = np.sin(2 * np.pi * (f * u + f * .12 * u * u / .1)) * np.exp(-u / fall) * (1 - np.exp(-u / .004)); x = np.zeros((N, 2)); x[k] = tone[:, None]
    s = noise(int(t * 100), 900, 3800)[k] * (np.exp(-u / .07) * (1 - np.exp(-u / .01)))[:, None]; x[k] += .16 * s
    return x * db(level - loudness(x[int((t - .1) * SR):int((t + .6) * SR)], .2, .02)[1].max())
drops = drop(42.10, 498, -44) + drop(42.24, 742, -48, .05) + drop(46.72, 372, -43, .13) + drop(46.86, 498, -48, .06)      # B, F#, F#, B: never a D
drops = drops + .35 * np.stack([fftconvolve(drops[:, i], hall[:, i])[:N] for i in (0, 1)], 1)

mix = (music + sea + drops) * db(end)
mix *= db(-14 - over(mix, 0, 60)); mix[:48] *= np.linspace(0, 1, 48)[:, None]
sf.write(OUT, mix.astype(np.float32), SR, subtype='FLOAT')

# ---------- what came out, by numbers
g = lambda x: over(x, 6, 41); print('levels in LUFS, in the turn (6 to 41 s) and on the last chord (48.3 to 50.6 s)')
for k in list(SEND): print(f'  {k:8}{g(part[k]):7.1f}{over(part[k], 48.3, 50.6):8.1f}')
print('whole mix: ' + ', '.join(f'{a}-{b} {over(mix, a, b):.1f}' for a, b in ((0, 3), (3.2, 5.6), (5.8, 12.2), (12.3, 18.7), (18.8, 27.3), (27.4, 33.8), (33.9, 41), (42.2, 44), (44, 46), (46, 48.2), (48.3, 50.6), (50.6, 52.4), (52.5, 55.4), (55.4, 58), (58, 59.5))))
t, l = loudness(mix); print('round the last note, every 0.2 s from 47.6: ' + ' '.join(f'{v:.0f}' for v in l[476:540:2]))
def rings(n):                                                       # when a note of the comb reaches half its height, from the start of its frame
    a = int((n['t'] - .02) * SR); e = np.abs(part['box'][a:a + int(.16 * SR)]).max(1); return n['t'] - .02 + np.argmax(e > .5 * e.max()) / SR - round(n['t'] * 30) / 30
r = np.array([rings(n) for n in notes if n['status'] in ('open', 'disputed') and n['midi'] > 41]) * 1000; print(f'the comb rings {r.min():.0f} to {r.max():.0f} ms after its frame begins, {np.median(r):.0f} as a rule (a frame lasts 33)')
print(f'peak {20 * np.log10(np.abs(mix).max()):.1f} dBFS')
