#!/usr/bin/env python3
"""The score of film 10, "The Music Box", worked out from the site's own map (src/generated/map.json).

  python3 score.py [map.json] [out folder]      needs mido and numpy; writes music-box.mid, notes.json, notes.txt, turn.json
Pitch   follows how long each question has been open: longer is always lower or equal, never higher.
Time    follows where each light sits round the mountain, rounded to the nearest eighth note.
Harmony, scale and instruments are choices. The scale leaves out one note, D, which nothing plays until an answered question does.
"""
import json, math, pathlib, sys
import numpy as np, mido
here = pathlib.Path(__file__).parent
M = json.load(open(sys.argv[1] if len(sys.argv) > 1 else here.parents[2] / 'src/generated/map.json')); out = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else here); out.mkdir(parents=True, exist_ok=True)
E = 0.36                                    # one eighth note in seconds: 3/4 time, a crotchet every 0.72 s, 83.3 beats a minute
START, SLOTS = 16, 96                       # the turn begins on eighth 16 (5.76 s) and takes 96 eighths (34.56 s)
NAMES = 'C C# D D# E F F# G G# A A# B'.split(); name = lambda p: NAMES[p % 12] + str(p // 12 - 1)
SCALE = [p for p in range(57, 94) if p % 12 in (9, 11, 1, 4, 6, 7)]     # A B C# E F# G from A3 to A6. No D.
ang = lambda o: math.atan2(o['pos'][2], o['pos'][0]) % (2 * math.pi)
qs = sorted(M['questions'], key=lambda q: -q['years']); th0 = ang(next(q for q in qs if q['id'] == 'beginning'))
old = {2401: 31, 2376: 33, 2326: 40}         # the eight oldest: G1, A1, E2
new = [q for q in qs if q['years'] < 2000]; depth = lambda years: -26 * math.log10(1 + years / 9)      # the site's own depth rule, src/world/height.js
lo, hi = depth(max(q['years'] for q in new)), depth(min(q['years'] for q in new))
def pitch(years):
    if years in old: return old[years]
    return SCALE[round((depth(years) - lo) / (hi - lo) * (len(SCALE) - 1))]          # as high in the scale as the light is in the water
KIND = {'open': 'music box', 'disputed': 'music box, stuttering', 'framing': 'glass', 'claimed': 'celesta, sliding up'}
notes = []
def add(slot, q, part): notes.append(dict(t=round(slot * E, 2), slot=slot, id=q['id'], name=q['name'], years=q['years'], midi=pitch(q['years']), pitch=name(pitch(q['years'])), instrument='deep bell' if q['years'] > 2000 else KIND[q['status']], status=q['status'], angle=round(ang(q), 4), part=part))
by = {q['id']: q for q in qs}
add(0, by['beginning'], 'hook'); add(9, by['hubble-tension'], 'hook')
for q in qs:
    turn = (ang(q) - th0) % (2 * math.pi); turn = 2 * math.pi if turn < 1e-6 else turn
    add(START + max(1, round(turn / (2 * math.pi) * SLOTS)), q, 'turn')
# the nine answered: pitch by how long each one waited, on the notes of D major
wait = lambda a: a['answered'] - a['asked'] - (1 if a['asked'] < 0 else 0)      # there was no year nought
nine = sorted(M['answered'], key=lambda a: -wait(a)); RING = [38, 62, 66, 69, 74, 78, 81, 86, 90]        # D2, then D4 F#4 A4 D5 F#5 A5 D6 F#6
FLAG = [134, 146, 147, 148, 149, 150, 151, 152, 153]
for a, p, s in zip(nine, RING, FLAG): notes.append(dict(t=round(s * E, 2), slot=s, id=a['id'], name=a['name'], years=wait(a), midi=p, pitch=name(p), instrument='deep bell' if p < 41 else 'music box and tubular bell', status='answered', angle=round(ang(a), 4), part='island'))
notes.sort(key=lambda n: (n['slot'], n['midi']))
# held chords, each one chosen because most of the lights that pass while it lasts belong to it
CHORDS = [(16, 34, [45, 49, 54, 59], 'A C# F# B'), (34, 52, [43, 49, 57, 59], 'G C# A B'), (52, 76, [40, 47, 54, 57], 'E B F# A'), (76, 94, [43, 47, 52, 54], 'G B E F#'), (94, 117, [45, 49, 55, 59], 'A C# G B'), (134, 168, [38, 45, 54, 62, 69], 'D A F# D A')]
# ---------- MIDI: 480 ticks a crotchet, so 240 an eighth
mid = mido.MidiFile(ticks_per_beat=480); T = mido.MidiTrack(); mid.tracks.append(T); T.append(mido.MetaMessage('set_tempo', tempo=round(2 * E * 1e6), time=0)); T.append(mido.MetaMessage('time_signature', numerator=3, denominator=4, time=0))
ev = []; tick = lambda s: int(round(s / E * 240))
def note(ch, p, t, d, v): ev.append((tick(t), 1, mido.Message('note_on', channel=ch, note=p, velocity=int(v)))); ev.append((tick(t + d), 0, mido.Message('note_off', channel=ch, note=p, velocity=0)))
PROG = {0: 10, 1: 11, 2: 92, 3: 8, 4: 0, 5: 14, 6: 48, 7: 52, 8: 42, 10: 8}      # General MIDI, counted from 0: music box, vibraphone, glass pad, celesta, piano, tubular bells, strings, choir, cello, celesta
VOL = {0: 127, 1: 84, 2: 100, 3: 120, 4: 104, 5: 70, 6: 62, 7: 36, 8: 70, 10: 120}; REV = {0: 60, 1: 60, 2: 80, 3: 60, 4: 50, 5: 80, 6: 80, 7: 90, 8: 70, 10: 60}
for c, p in PROG.items(): ev += [(0, 0, mido.Message('program_change', channel=c, program=p)), (0, 0, mido.Message('control_change', channel=c, control=7, value=VOL[c])), (0, 0, mido.Message('control_change', channel=c, control=91, value=REV[c]))]
for n in notes:
    t, p = n['slot'] * E, n['midi']; accent = 1.0 if n['slot'] % 6 == 4 else 0.9 if n['slot'] % 2 == 0 else 0.8         # a light lean on the first beat of each bar (bars start on eighth 16)
    if p < 41: note(4, p, t, 5.0, 112); note(4, p + 12, t, 5.0, 84); note(5, p + 24, t, 5.0, 78); note(8, p + 12, t + .03, 3.2 if n['part'] != 'hook' else 2.9, 74)
    elif n['status'] == 'answered': note(0, p, t, 3.0, 104); note(5, p, t, 4.0, 66)
    elif n['status'] == 'disputed':
        for k, (dt, v) in enumerate(((0, 104), (.13, 72), (.22, 52), (.36, 60))): note(0, p, t + dt, .1 if k < 3 else 1.6, v)
    elif n['status'] == 'framing': note(2, p, t, 1.5, 96); note(0, p, t, .8, 44)
    elif n['status'] == 'claimed':
        ch = 3 if n['id'] == 'navier-stokes' else 10; note(ch, p, t, 1.7, 116)                           # two channels, so one slide cannot bend the other
        for k in range(25): x = k / 24; ev.append((tick(t + .12 + .75 * x), 0, mido.Message('pitchwheel', channel=ch, pitch=int(8191 * x * x * (3 - 2 * x)))))          # up a tone
        ev.append((tick(t + 1.72), 2, mido.Message('pitchwheel', channel=ch, pitch=0)))
    else: note(0, p, t, 2.2, 108 * accent); note(1, p, t, 1.4, 62 * accent)
for a, b, ps, _ in CHORDS:
    final = a == 134
    for i, p in enumerate(ps):
        bars = [(a, b)] if final else [(x, min(x + 6, b)) for x in range(a, b, 6)]                       # the strings take a new bow at every bar, so the ear can find the three
        for k, (x, y) in enumerate(bars): note(6, p, x * E, (y - x) * E + (.3 if y == b and not final else -.02), (58 if i else 52) + (18 if final else 0) + (12 if a == 94 else 0) + (6 if k == 0 else 0))
        note(7, p + 12, a * E + .2, (b - a) * E, 46 + (12 if final or a == 94 else 0))
last = 0
for t, _, m in sorted(ev, key=lambda e: (e[0], e[1])): T.append(m.copy(time=t - last)); last = t
mid.save(out / 'music-box.mid')
# ---------- the turn: camera angle against time, passing every light exactly on its beat
sl = {}; 
for n in notes:
    if n['part'] == 'turn': sl.setdefault(n['slot'], []).append((n['angle'] - th0) % (2 * math.pi) if n['id'] != 'beginning' else 2 * math.pi)
xs = [START - 0.0] + sorted(sl); ys = [0.0] + [float(np.mean(sl[s])) for s in sorted(sl)]
def turning(fps=30):                        # straight lines between the beats, then smoothed, so the mountain never jerks
    q = np.arange(-3 * fps, int(SLOTS * E * fps) + 3 * fps + 1) / fps; y = np.interp(q / E + START, xs, ys); k = np.exp(-.5 * (np.arange(-2 * fps, 2 * fps + 1) / (.45 * fps)) ** 2)
    return q[2 * fps:-2 * fps], np.convolve(y, k / k.sum(), 'same')[2 * fps:-2 * fps]
tq, ty = turning()
json.dump(dict(eighth=E, start=START * E, end=(START + SLOTS) * E, first_angle=th0, fps=30, first_frame_at=round(START * E + float(tq[0]), 3), angle=[round(float(v), 5) for v in ty]), open(out / 'turn.json', 'w'))
json.dump(dict(eighth=E, notes=notes, chords=[dict(t=round(a * E, 2), until=round(b * E, 2), midi=p, notes=[name(x) for x in p]) for a, b, p, _ in CHORDS]), open(out / 'notes.json', 'w'), indent=1)
open(out / 'notes.txt', 'w').write('\n'.join(f"{n['t']:6.2f}  {n['pitch']:<4} {n['instrument']:<26} {n['id']:<24} {n['years']:>5} years" for n in notes) + '\n')
if __name__ == '__main__':
    w = np.degrees(np.gradient(ty, tq)); mid_ = (tq > 1.2) & (tq < SLOTS * E - 1.2); miss = [abs(np.degrees(np.interp((s_ - START) * E, tq, ty) - v)) for s_, v in zip(xs, ys)]
    print(len(notes), 'notes; turning speed degrees a second: mean %.1f min %.1f max %.1f; a light is at most %.1f degrees from the string on its beat, %.1f on average' % (w[mid_].mean(), w[mid_].min(), w[mid_].max(), max(miss), np.mean(miss)))
    turn = [n for n in notes if n['part'] == 'turn']; used = {n['slot'] for n in turn}; print('eighths used in the turn', len(used), 'largest chord', max(sum(n['slot'] == s for n in turn) for s in used), 'longest gap', max(np.diff(sorted(used))), 'eighths')
    off = [abs((n['slot'] - START) - ((n['angle'] - th0) % (2 * math.pi) or 2 * math.pi) / (2 * math.pi) * SLOTS) * E for n in turn if n['id'] != 'beginning']; print('light crossing moved to its beat by at most %.2f s' % max(off))
    mono = sorted(turn, key=lambda n: n['years']); print('older never higher:', all(a['midi'] >= b['midi'] for a, b in zip(mono, mono[1:]))); print('any D before the island:', any(n['midi'] % 12 == 2 for n in notes if n['part'] != 'island'))
    up = [n['midi'] for n in turn if n['midi'] > 41]; st = np.abs(np.diff(up)); print('melody range', name(min(up)), name(max(up)), 'repeats %d of %d, steps of a tone or less %d, leaps over an octave %d' % ((st == 0).sum(), len(st), ((st > 0) & (st <= 2)).sum(), (st > 12).sum()))
    fit = [any(a <= n['slot'] < b and n['midi'] % 12 in {p % 12 for p in ps} for a, b, ps, _ in CHORDS) for n in turn]; print('notes that belong to the chord under them: %d of %d' % (sum(fit), len(fit)))
    print('deep notes at', [(n['t'], n['name'], n['pitch']) for n in turn if n['midi'] < 41]); print(' '.join(n['pitch'] for n in turn))
