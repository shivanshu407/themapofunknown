#!/usr/bin/env python3
"""The galaxy of film 06, "Weigh It": 140,000 points on the measured speeds of NGC 3198, then let go.

Needs numpy and ffmpeg only.
  galaxy.py still out.jpg --field measured|seen|halo --myr 300
  galaxy.py clip  out.mp4 --field seen --from 0 --to 600 --seconds 9.6 --fps 30 [--turn -300]
  galaxy.py check            prints who leaves, who stays, and the numbers used in the script
Fields: measured = every point kept on its circle at the measured speed. seen = only the pull of the stars (19 billion suns)
and gas, points start on the measured circles at the measured speeds. halo = the same start, plus the site's best halo.
Data and formulas are the ones in the site's own experiment, src/widgets/experiments.js (SPARC, Lelli, McGaugh and Schombert 2016).
"""
import argparse, subprocess
import numpy as np
# radius kpc, measured speed, its error, gas speed, star speed for 1 solar mass per solar luminosity (km/s)
D = np.array([[0.32,24.4,35.9,0,63.28],[0.64,43.3,16.3,0,73.66],[0.96,45.5,16.1,0,78.98],[1.28,58.5,15.4,0.35,82.7],[1.61,68.8,7.61,0.15,84.22],[1.93,76.9,10.3,-0.05,83.17],[2.24,82,8.09,-0.47,87.04],
[2.57,86.9,7.6,-0.95,88.91],[2.89,97.6,3.03,-1.43,88.98],[3.21,100,5.31,-1.14,93.81],[3.54,107,7.51,-0.39,101.22],[3.85,113,7.32,0.36,108.53],[4.17,117,5.21,1.52,115.51],[4.5,119,5.67,3.07,120.51],
[4.82,127,5.39,4.63,125.42],[5.15,132,4.34,6.02,129.4],[5.46,134,2.36,7.16,133.15],[5.78,137,0.89,8.31,136.45],[6.1,140,2.84,9.46,139.41],[6.43,142,0.88,10.61,141.85],[6.74,144,1.23,11.77,142.32],
[7.06,146,1.57,12.87,140.94],[8.04,147,3,16.39,135.68],[9.04,148,3,20.03,130.79],[10.04,152,2,23.68,128.1],[11.04,155,2,27.08,126.67],[12.05,156,2,30.11,124.98],[14.05,157,2,34.48,118.12],[16.07,153,2,36.43,108.22],
[18.13,153,2,37.76,101.1],[20.05,154,2,39.83,96.4],[22.12,153,2,40.92,91.56],[24.03,150,2,41.77,87.03],[26.1,149,2,43.71,82.67],[28.16,148,2,45.41,79.06],[30.08,146,2,45.29,76.07],[32.14,147,2,44.56,73.27],
[34.06,148,2,44.81,70.91],[36.12,148,2,45.9,68.62],[38.19,149,2,46.75,66.59],[40.1,150,2,47.48,64.84],[42.17,150,3,48.93,63.1],[44.08,149,3,47.84,61.63]])
G, LIGHT, R, KMS, KLY = 4.30091e-6, 37.6, 44.08, 1 / 977.792, 3.26156      # KMS: 1 km/s in kpc per million years
STARS, HALO, RC = 19, 188, 2.694                                          # billion suns, billion suns, kpc (the site's own best halo)
rk, vk = D[:, 0], D[:, 1]
seen2 = lambda stars: D[:, 3] * abs(D[:, 3]) + stars / LIGHT * D[:, 4] ** 2
halo2 = lambda x: G * HALO * 1e9 / R * (1 - RC / x * np.arctan(x / RC)) / (1 - RC / R * np.arctan(R / RC))
def table(v2):   # speed squared at any distance: solid body inside the first dot, straight lines between dots, no more weight beyond the last
    return lambda x: np.where(x > R, v2[-1] * R / np.maximum(x, 1e-9), np.where(x < rk[0], v2[0] * (x / rk[0]) ** 2, np.interp(x, rk, v2)))
measured, seen = table(vk ** 2), table(seen2(STARS))
with_halo = lambda x: seen(x) + np.where(x > .05, halo2(np.maximum(x, .05)), halo2(.05) * (x / .05) ** 2)

def points(seed=3198, n=140000):          # where the points start and how bright they are: a drawing choice. How they move is not.
    g = np.random.default_rng(seed); k = g.random(n); rad = np.empty(n)
    def expd(m, h, lo, hi):
        x = []
        while sum(map(len, x)) < m: c = g.gamma(2, h, m); x.append(c[(c > lo) & (c < hi)])
        return np.concatenate(x)[:m]
    a, b, c = k < .14, (k >= .14) & (k < .62), k >= .62
    rad[a] = expd(a.sum(), 1.1, .05, R); rad[b] = expd(b.sum(), 7.0, .3, R); rad[c] = expd(c.sum(), 13.0, 8, R)
    e = c & (g.random(n) < np.clip((rad - 34) / 14, 0, 1)); rad[e] = expd(e.sum(), 9, 6, 34)
    P = dict(r=rad, th=g.uniform(0, 2 * np.pi, n), z=g.normal(0, 1, n) * (.18 + 1.1 * np.exp(-(rad / 2.2) ** 2) + .004 * rad), lum=g.lognormal(0, .75, n), u=g.random(n), g2=g.random(n))
    q = np.clip(rad / 13, 0, 1)[:, None]; base = GOLD * (1 - q) ** 1.2 + SILVER * (1 - (1 - q) ** 1.2); s = P['g2'][:, None]
    P['col'] = np.where(s < .12, WARM, np.where(s > .8, ICE * q + GOLD * (1 - q), base)); return P
GOLD, WARM, SILVER, ICE = np.array([1, .62, .24]), np.array([1, .80, .52]), np.array([.80, .89, 1.]), np.array([.62, .80, 1.])
PITCH, OMP, R0 = np.radians(15), 153 * KMS / 16.07, 6.0
def arms(r, th, t):                       # two trailing arms drawn as light: points brighten as they pass through. Drawn, not computed.
    L = np.log(np.maximum(r, .4)); q = th - OMP * t
    psi = 2 * (q + (L - np.log(R0)) / np.tan(PITCH)) + .55 * np.sin(3 * th + 3.9 * L - 3 * OMP * t)
    lump = 1 + .38 * np.sin(9 * q + 11 * L) + .32 * np.sin(14 * q - 17 * L + 1) + .28 * np.sin(23 * q + 31 * L + 2) + .22 * np.sin(37 * q - 29 * L)
    w = np.exp(2.3 * (np.cos(psi) - 1)) * np.clip(lump, .12, 2.2) + .22 * np.exp(5 * (np.cos(psi * 1.5 + 2.2 * L) - 1))
    fade = np.clip((r - 1.5) / 4, 0, 1) * np.clip((R + 6 - r) / 16, .35, 1); return (1 - fade) * .55 + fade * (.13 + 1.55 * w), w * fade
def start(P, t=0.):                       # on the measured circles at the measured speeds, t million years from frame one
    v = np.sqrt(measured(P['r'])) * KMS; th = P['th'] + v / P['r'] * t; w, a = arms(P['r'], th % (2 * np.pi), t)
    return [P['r'] * np.cos(th), P['r'] * np.sin(th), -v * np.sin(th), v * np.cos(th), w, a]
def pull(f):
    def a(x, y): q = np.maximum(np.hypot(x, y), .03); k = -f(q) * KMS ** 2 / q ** 2; return k * x, k * y
    return a
def leap(s, acc, T, dt=1.):               # leapfrog, one million years a step
    x, y, vx, vy = s[:4]; n = max(1, int(np.ceil(T / dt))); h = T / n; ax, ay = acc(x, y)
    for _ in range(n): vx = vx + ax * h / 2; vy = vy + ay * h / 2; x = x + vx * h; y = y + vy * h; ax, ay = acc(x, y); vx = vx + ax * h / 2; vy = vy + ay * h / 2
    return [x, y, vx, vy, s[4], s[5]]
W, H = 1080, 1920
def cam(x, y, z, ppk=13.4, cx=575, cy=960, inc=np.radians(52), pa=np.radians(14), f=170.):   # tilted disc, long axis nearly upright
    X = x * np.cos(inc) + z * np.sin(inc); d = -x * np.sin(inc) + z * np.cos(inc); p = f / np.maximum(f - d, 1); X, Y = X * p, y * p
    return cx + ppk * (X * np.cos(pa) - Y * np.sin(pa)), cy - ppk * (X * np.sin(pa) + Y * np.cos(pa)), p * (f - d > 4)
def blur(img, s):
    pad = int(3 * s) + 2; fy = np.fft.fftfreq(H + pad)[:, None]; fx = np.fft.rfftfreq(W + pad)[None]; k = np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy)); out = np.empty_like(img)
    for c in range(3): out[..., c] = np.fft.irfft2(np.fft.rfft2(img[..., c], (H + pad, W + pad)) * k, (H + pad, W + pad))[:H, :W]
    return out
def splat(sx, sy, e):
    img = np.zeros((H, W, 3)); ok = (sx > 1) & (sx < W - 2) & (sy > 1) & (sy < H - 2); sx, sy, e = sx[ok], sy[ok], e[ok]; ix, iy = sx.astype(int), sy.astype(int); fx, fy = sx - ix, sy - iy
    for dx, dy, w in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        i = (iy + dy) * W + ix + dx
        for c in range(3): img[..., c] += np.bincount(i, w * e[:, c], W * H).reshape(H, W)
    return img
def draw(s, P, gain=1., **view):
    x, y, _, _, w, a = s; sx, sy, p = cam(x, y, P['z'], **view); e = (w * P['lum'] * p ** 1.5 * gain)[:, None] * P['col']; big = P['u'] > .985
    tot = blur(splat(sx, sy, e), .75) * .62 + blur(splat(sx[big], sy[big], e[big] * (1 + 5 * np.clip(a[big], 0, 1))[:, None]), 1.7) * 5.2
    h = np.maximum(tot + blur(tot, 7) * .42 + blur(tot, 30) * .26 + blur(tot, 100) * .12, 0); L = h.max(2, keepdims=True)
    v = h * (1 - np.exp(-L)) / np.maximum(L, 1e-9); v = v + (1 - v) * .22 * np.clip(L - 1.2, 0, 6) / 6; v = np.clip(v + np.array([.0012, .0018, .0036]), 0, 1)
    return (np.clip(v ** (1 / 2.05) + np.random.default_rng(1).normal(0, .0035, (H, W, 1)), 0, 1) * 255 + .5).astype(np.uint8)
def check():
    P = points(); r0 = P['r']; far = r0 > 12; rim = r0 > 40; g = np.geomspace(.03, 3000, 400000); I = seen(g) / g; I = np.concatenate([[0], np.cumsum((I[1:] + I[:-1]) / 2 * np.diff(g))])
    E = measured(r0) / 2 + np.interp(r0, g, I - I[-1] - seen(np.array([3000.]))[0]); print('leaves for good: starts beyond %.1f kpc (%.0f light years), %.0f%% of the points drawn' % (r0[E > 0].min(), r0[E > 0].min() * KLY * 1000, 100 * (E > 0).mean()))
    for name, f in (('seen', seen), ('halo', with_halo)):
        s = start(P); t = 0
        for T in (100, 200, 300, 450, 600, 1000, 2000):
            s = leap(s, pull(f), T - t); t = T; q = np.hypot(s[0], s[1]); print('%-5s %4d Myr  started beyond 12 kpc and now outside the old disc: %5.1f%%   outermost points now at %.0f thousand light years' % (name, T, 100 * (q[far] > R).mean(), np.median(q[rim]) * KLY), flush=True)
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('what'); ap.add_argument('out', nargs='?'); ap.add_argument('--field', default='measured'); ap.add_argument('--myr', type=float, default=0)
    ap.add_argument('--from', dest='a', type=float, default=0); ap.add_argument('--to', type=float, default=600); ap.add_argument('--seconds', type=float, default=9.6); ap.add_argument('--fps', type=int, default=30); ap.add_argument('--turn', type=float, default=0); o = ap.parse_args()
    if o.what == 'check': raise SystemExit(check())
    P = points(); acc = pull(with_halo if o.field == 'halo' else seen)
    def ff(args): return subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(o.fps), '-i', '-', *args], stdin=subprocess.PIPE)
    def relight(s, t): s[4], s[5] = arms(np.hypot(s[0], s[1]), np.arctan2(s[1], s[0]) % (2 * np.pi), t); return s   # arms go on turning while the disc holds
    if o.what == 'still':
        s = start(P, o.turn + (o.myr if o.field == 'measured' else 0))
        if o.field != 'measured' and o.myr: s = leap(s, acc, o.myr)
        if o.field == 'halo': s = relight(s, o.turn + o.myr)
        p = ff(['-frames:v', '1', '-q:v', '2', o.out]); p.stdin.write(draw(s, P).tobytes()); p.stdin.close(); p.wait()
    if o.what == 'clip':
        N = round(o.seconds * o.fps); ts = np.linspace(o.a, o.to, N, endpoint=False); p = ff(['-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', o.out]); s = start(P, o.turn); now = 0
        for t in ts:
            if o.field == 'measured': s = start(P, o.turn + t)
            elif t > now: s = leap(s, acc, t - now); now = t
            if o.field == 'halo': s = relight(s, o.turn + t)
            p.stdin.write(draw(s, P).tobytes())
        p.stdin.close(); p.wait()
