#!/usr/bin/env python3
"""Do the lamps we draw sit on the lights the site drew? Looks for the bright core of every light in the bare footage, on its beat.

  python3 check.py <scratch folder>        reads beats.json (from probe.cjs) and map/*.jpg
"""
import json, pathlib, sys
import numpy as np
from PIL import Image

S = pathlib.Path(sys.argv[1]); far = []
for b in json.load(open(S / 'beats.json'))['beats']:
    if b['id'] == 'atoms': continue
    a = np.asarray(Image.open(S / f"map/{b['frame']:05d}.jpg").convert('RGB')).astype(float); x, y = b['x'], b['y']
    x0, y0 = int(x) - 13, max(0, int(y) - 13); w = a[y0:y0 + 27, x0:x0 + 27].max(2) + a[y0:y0 + 27, x0:x0 + 27, 0]
    w = np.clip(w - np.percentile(w, 60), 0, None) ** 2; Y, X = np.mgrid[y0:y0 + w.shape[0], x0:x0 + w.shape[1]] + .5
    cx, cy = (w * X).sum() / w.sum(), (w * Y).sum() / w.sum(); far.append((np.hypot(cx - x, cy - y), b['id'], round(cx - x, 1), round(cy - y, 1), round(b['string'] - b['x'], 2)))
far.sort(reverse=True)
print(f'{len(far)} lights. Lamp to real light, on the beat: {np.mean([f[0] for f in far]):.1f} px on average. String to lamp: at most {max(abs(f[4]) for f in far):.2f} px. Farthest:')
for f in far[:6]: print('  %-22s %.1f px (%+.1f, %+.1f)' % (f[1], f[0], f[2], f[3]))
