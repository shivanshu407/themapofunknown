#!/usr/bin/env python3
"""The galaxy of film 06 as numbered JPEG frames. Same points, same sums and same picture as videos/kit/weigh-it/galaxy.py,
about ten times faster: every blur there is a multiplication on the frequency side, so all five are done in one pass
(two transforms out, one back) in place of ten.

  galaxy.py clips <folder> [g1 g2 ...]     writes <folder>/g1/00000.jpg and so on; with no names, all five clips
  galaxy.py still <out.jpg> <clip> <frame>
  galaxy.py same                           largest difference from the kit's own renderer, in steps of 255
Needs numpy, scipy and pillow (~/tts/bin/python has them)."""
import os, pathlib, sys, time
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np
from PIL import Image
from scipy import fft
sys.dont_write_bytecode = True; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / 'kit/weigh-it'))
import galaxy as kit

FPS, W, H, PAD = 30, kit.W, kit.H, 304
# name: field, turn before letting go, from, to (million years), frames. 66.7 million years a second in shots 1, 2, 3 and 11, 100 in shot 7.
CLIPS = {
    'g1': ('measured', 0.0, 0.0, 106.7, 48),
    'g2': ('seen', 106.7, 0.0, 600.0, 270),
    'g3': ('measured', 0.0, 706.7, 1046.7, 153),
    'g4': ('halo', 1000.0, 0.0, 600.0, 180),
    'g5': ('measured', 0.0, -226.7, 0.0, 102),
}

shape = [fft.next_fast_len(n + PAD, real=True) for n in (H, W)]
fy, fx = np.fft.fftfreq(shape[0])[:, None], np.fft.rfftfreq(shape[1])[None]
K = lambda s: np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy))
GLOW = 1 + .42 * K(7) + .26 * K(30) + .12 * K(100)
FINE, BIG = [(k * GLOW).astype(np.float32) for k in (.62 * K(.75), 5.2 * K(1.7))]
GRAIN = np.random.default_rng(1).normal(0, .0035, (H, W, 1)).astype(np.float32)

def splat(sx, sy, e):
    """One light at a time on to the four nearest pixels, channel first."""
    ok = (sx > 1) & (sx < W - 2) & (sy > 1) & (sy < H - 2); sx, sy, e = sx[ok], sy[ok], e[ok]
    ix, iy = sx.astype(int), sy.astype(int); fx, fy = sx - ix, sy - iy
    i = np.concatenate([iy * W + ix, iy * W + ix + 1, (iy + 1) * W + ix, (iy + 1) * W + ix + 1])
    w = np.concatenate([(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy])
    return np.stack([np.bincount(i, w * np.tile(e[:, c], 4), W * H).reshape(H, W) for c in range(3)]).astype(np.float32)

def draw(s, P):
    x, y, _, _, w, a = s; sx, sy, p = kit.cam(x, y, P['z']); e = (w * P['lum'] * p ** 1.5)[:, None] * P['col']; big = P['u'] > .985
    fine, star = splat(sx, sy, e), splat(sx[big], sy[big], e[big] * (1 + 5 * np.clip(a[big], 0, 1))[:, None])
    f = fft.rfft2(fine, shape) * FINE + fft.rfft2(star, shape) * BIG
    h = np.maximum(fft.irfft2(f, shape, overwrite_x=True)[:, :H, :W].transpose(1, 2, 0), 0); L = h.max(2, keepdims=True)
    v = h * (-np.expm1(-L) / np.maximum(L, 1e-9)); v += (1 - v) * (.22 / 6 * np.clip(L - 1.2, 0, 6))
    v = np.clip(v + np.array([.0012, .0018, .0036], np.float32), 0, 1)
    return (np.clip(v ** np.float32(1 / 2.05) + GRAIN, 0, 1) * 255 + .5).astype(np.uint8)

def states(P, name):
    """The points at every frame of a clip, in order."""
    field, turn, a, b, n = CLIPS[name]; acc = kit.pull(kit.with_halo if field == 'halo' else kit.seen); s, now = kit.start(P, turn), 0
    for t in np.linspace(a, b, n, endpoint=False):
        if field == 'measured': s = kit.start(P, turn + t)
        elif t > now: s, now = kit.leap(s, acc, t - now), t
        if field == 'halo': s[4], s[5] = kit.arms(np.hypot(s[0], s[1]), np.arctan2(s[1], s[0]) % (2 * np.pi), turn + t)      # the arms go on turning while the disc holds
        yield s

save = lambda img, f: Image.fromarray(img).save(f, quality=97, subsampling=0)

if __name__ == '__main__':
    what, P = sys.argv[1], kit.points()
    if what == 'still':
        for i, s in enumerate(states(P, sys.argv[3])):
            if i == int(sys.argv[4]): save(draw(s, P), sys.argv[2]); break
    if what == 'same':
        for myr in (0, 300):
            s = kit.start(P); s = kit.leap(s, kit.pull(kit.seen), myr) if myr else s
            t0 = time.time(); a = kit.draw(s, P).astype(int); t1 = time.time(); b = draw(s, P).astype(int); t2 = time.time(); d = abs(a - b)
            print(f'{myr} million years: largest difference {d.max()}, mean {d.mean():.5f}; kit {t1 - t0:.2f} s, here {t2 - t1:.2f} s')
    if what == 'clips':
        for name in sys.argv[3:] or CLIPS:
            d = pathlib.Path(sys.argv[2]) / name; d.mkdir(parents=True, exist_ok=True); t0 = time.time()
            for i, s in enumerate(states(P, name)): save(draw(s, P), d / f'{i:05d}.jpg')
            print(f'{name}: {i + 1} frames in {time.time() - t0:.0f} s', flush=True)
