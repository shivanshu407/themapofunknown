#!/usr/bin/env python3
"""How the mountain turns in film 10: one camera angle for every frame of the film, so that every light is on the string on its beat.

  python3 turn.py out.json        reads notes.json and the site's map; run from anywhere

A light is meant to have carried the string LEAD radians past its place when its note sounds (that is 64 px for the deepest
light and about 25 px for most), because that is when the string slips off it and rings. The curve is the smoothest one, in
the sense of least change of acceleration, that comes close to that for all 66 lights. It starts and ends at rest.
"""
import json, math, pathlib, sys
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[3]
FPS, LEAD = 30, 0.030
REST, STILL, FRAMES = 158, 1368, 1800          # the last frame before it moves, the first after it has stopped, the whole film
FACING_ATOMS = 1.841                           # the angle at which Atoms stands on the string's own line
SMOOTH = 8e4                                   # how much smoothness counts against meeting each light
WEIGHT = {'nature-of-time': 3, 'fate-of-the-universe': 2.5, 'dark-oxygen': 2, 'holography': 2, 'quantum-gravity': 1.5}

first = json.load(open(ROOT / 'videos/kit/music-box/turn.json'))['first_angle']
notes = [n for n in json.load(open(ROOT / 'videos/kit/music-box/notes.json'))['notes'] if n['part'] == 'turn']
full = 2 * math.pi
goal = lambda n: LEAD + (full if n['id'] == 'beginning' else (n['angle'] - first) % full)
last = FACING_ATOMS - first + full

n = STILL - REST + 1
A, b = np.zeros((n, n)), np.zeros(n)
for x in notes:
    f, w = round(x['t'] * FPS) - REST, WEIGHT.get(x['id'], 1)
    A[f, f] += w; b[f] += w * goal(x)
D = np.zeros((n - 3, n))
for i in range(n - 3): D[i, i:i + 4] = [-1, 3, -3, 1]
A += SMOOTH * D.T @ D
for i, v in [(0, LEAD), (1, LEAD), (2, LEAD), (n - 3, last), (n - 2, last), (n - 1, last)]: A[i, i] += 1e9; b[i] += 1e9 * v
move = np.linalg.solve(A, b)
angle = np.concatenate([np.full(REST, LEAD), move, np.full(FRAMES - REST - n, last)]) + first
end = np.arange(FRAMES) / FPS - 56.2                                    # behind the site's own words it begins to turn again, up to 2 degrees a second
angle += np.radians(2) * np.where(end > 2, end - 1, np.clip(end, 0, 2) ** 2 / 4)
json.dump([round(float(a), 6) for a in angle], open(sys.argv[1], 'w'))

speed = np.degrees(np.gradient(angle)) * FPS; turn = speed[int(6.8 * FPS):int(40.3 * FPS)]
late = [math.degrees(angle[round(x['t'] * FPS)] - first - goal(x)) for x in notes]
print(f'{len(angle)} frames. In the turn {turn.min():.1f} to {turn.max():.1f} degrees a second. On its beat a light is within {max(map(abs, late)):.1f} degrees of its goal, {np.std(late):.1f} as a rule')
