// A blackboard. Marks are not drawn in colour but as pressure: how hard the chalk was pushed at each point, in one picture whose red, green and blue
// stand for white, yellow and pink chalk. A small shader then asks at every pixel whether the chalk was pushed hard enough to reach down to that height
// of the board's tooth. The tooth never moves, so drawings slide over the grain as they would on a real board, and a light touch leaves only the peaks.
import { rng } from '/videos/kit/kit.js';
import { measure, along } from './measure.mjs';

export const W = 1080, H = 1920;
export const sheet = (w = W, h = H, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', o)]; };
const BOARD = '#1f4438';
/** Chalks, as pressure. */
export const WHITE = 'W', YELLOW = 'Y', PINK = 'P';
const tone = (c, p) => { const v = Math.round(255 * Math.min(1, Math.max(0, p))); return c === WHITE ? `rgb(${v},0,0)` : c === YELLOW ? `rgb(0,${v},0)` : `rgb(0,0,${v})`; };

// ---------------------------------------------------------------- marks

const waves = (() => { const r = rng(77), v = Array.from({ length: 1024 }, r); return (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return v[i & 1023] * (1 - u) + v[(i + 1) & 1023] * u; }; })();

/** One pull of the chalk. o: { c: chalk, w: width, p: pressure 0 to 1, from, to: the part drawn so far, 0 to 1, closed, seed } */
export function line(g, pts, o) {
  const m = measure(pts, o.closed), a = (o.from ?? 0) * m.len, b = (o.to ?? 1) * m.len; if (b - a < 0.01) return;
  const w = o.w, p = o.p ?? 1, sd = (o.seed ?? 1) * 37.7, step = Math.max(5, w * 1.7), { q, at } = m;
  g.lineCap = g.lineJoin = 'round';
  let i = 1; while (at[i] <= a) i++;
  for (let s = a, last = along(m, a); s < b - 1e-6;) {
    const e = Math.min(b, s + step), path = [last]; while (i < q.length && at[i] < e) path.push(q[i++]); last = along(m, e); path.push(last);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of path) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 > -20 && x0 < W + 20 && y1 > -20 && y0 < H + 20) {
      // The hand presses a little unevenly, more at the start of a stroke, and lets go at the end of it.
      const near = o.closed ? 1 : Math.min(1, 0.72 + (m.len - s) / (w * 5)), first = 1 + 0.12 * Math.exp(-s / (w * 2)), n = waves(s / 46 + sd), n2 = waves(s / 13 + sd * 3 + 200);
      const press = p * near * first * (0.80 + 0.16 * n + 0.10 * n2), wide = w * (0.90 + 0.2 * waves(s / 60 + sd + 500)), side = (waves(s / 30 + sd + 90) - 0.5) * w * 0.35;
      const run = (lw, v, dx) => { g.lineWidth = lw; g.strokeStyle = tone(o.c, v); g.beginPath(); path.forEach(([x, y], k) => k ? g.lineTo(x + dx, y - dx) : g.moveTo(x + dx, y - dx)); g.stroke(); };
      run(wide * 1.32, press * 0.38, 0); run(wide, press * 0.74, 0); run(wide * 0.55, press * 0.96, side);
    }
    s = e;
  }
}
/** A fat dot, ground into the board with a turn of the wrist. */
export function dot(g, x, y, r, c, p = 1) {
  if (r <= 0.3 || x < -60 || y < -60 || x > W + 60 || y > H + 60) return;
  for (const [k, v] of [[1.14, 0.42], [1, 0.80], [0.72, 0.98]]) { g.fillStyle = tone(c, p * v); g.beginPath(); g.arc(x + (k < 1 ? r * 0.08 : 0), y, r * k, 0, 7); g.fill(); }
}
export const square = (g, q, o) => { for (let i = 0; i < 4; i++) line(g, [q[i], q[(i + 1) % 4]], { ...o, p: (o.p ?? 1) * 0.98, seed: (o.seed ?? 1) + i }); if (o.r) q.forEach(([x, y]) => dot(g, x, y, o.r, o.c, o.p)); };

// ---------------------------------------------------------------- the eraser

/** Where the felt has got to at height y: a leaning, slightly wavering edge. x is the middle of the stroke. */
export const edge = (x, y, n = 0) => x - (y - 960) * 0.13 + 13 * Math.sin(y / 61 + n * 2.1) + 7 * Math.sin(y / 23 + n);
const streaks = (() => { const r = rng(5), v = Array.from({ length: 320 }, () => r()); return (y, n) => v[(Math.floor(y / 6) + n * 53) % 320]; })();
/** Everything left of the edge, less whatever the felt lets through. back: how far behind the edge, reach: how ragged. */
export function wiped(g, x, n, y0, y1, back, reach) {
  g.beginPath(); g.moveTo(-10, y0); for (let y = y0; y <= y1; y += 6) { const k = edge(x, y, n) - back - reach * streaks(y, n); g.lineTo(k, y); g.lineTo(k, Math.min(y1, y + 6)); } g.lineTo(-10, y1); g.closePath();
}
/** Takes the marks off g where the eraser has been. bands: [[y0, y1], ...] */
export function wipe(g, x, n, bands) {
  g.save(); g.globalCompositeOperation = 'source-over';
  for (const [y0, y1] of bands) for (const [back, reach, a] of [[-6, 26, 0.55], [14, 60, 0.6], [40, 130, 0.75], [150, 120, 1]]) { g.fillStyle = `rgba(0,0,0,${a})`; wiped(g, x, n, y0, y1, back, reach); g.fill(); }
  g.restore();
}

const felt = (() => { const r = rng(61); return Array.from({ length: 1500 }, () => ({ y: r() * (H + 60) - 30, w: 1 + 6 * r() * r(), out: 34 - 120 * r() ** 0.8, a: 0.45 + 0.55 * r(), k: r() })); })();
/** Takes the board itself off g, in long streaks, as if it had only ever been chalk. */
export function peel(g, x, n) {
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(-10, -10); for (let y = -10; y <= H + 10; y += 10) g.lineTo(edge(x, y, n) - 84, y); g.lineTo(-10, H + 10); g.closePath(); g.fill(); g.lineCap = 'round';
  for (const f of felt) { const e = edge(x, f.y, n), tip = e + f.out; g.strokeStyle = `rgba(0,0,0,${f.a})`; g.lineWidth = f.w; g.beginPath(); g.moveTo(e - 110, f.y + 9); g.quadraticCurveTo(e - 50, f.y + 5, tip, f.y - 3 * f.k); g.stroke(); }
  g.restore();
}

// ---------------------------------------------------------------- the board

const VERT = `attribute vec2 p; varying vec2 v; void main() { v = p * .5 + .5; v.y = 1. - v.y; gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `precision mediump float; varying vec2 v; uniform sampler2D marks, dust, slate;
void main() {
  vec4 s = texture2D(slate, v); vec3 d = texture2D(marks, v).rgb, u = texture2D(dust, v).rgb;
  float h = s.a; // the tooth: 0 is a peak that takes every touch, 1 a pit that chalk hardly reaches
  vec3 c = smoothstep(h - .13, h + .13, d * 1.13) * smoothstep(.0, .10, d) * (.90 + .10 * d);
  float body = .93 + .10 * (1. - h);
  vec3 o = s.rgb + u;
  o = mix(o, vec3(.953, .941, .894) * body, c.r); o = mix(o, vec3(1., .616, .722) * body, c.b); o = mix(o, vec3(1., .851, .353) * body, c.g); // yellow lies on top
  gl_FragColor = vec4(o, 1.);
}`;

/** The bare board and its tooth in one picture: colour in rgb, height in alpha (raw pixels, so that nothing is multiplied together on the way). */
function slate() {
  const [c, g] = sheet(), r = rng(9);
  g.fillStyle = BOARD; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) { g.save(); g.translate(r() * W, r() * H); g.rotate(-0.35 + r() * 0.3); const a = 0.010 + r() * 0.014, rx = 200 + r() * 380, ry = 26 + r() * 70;
    for (const k of [1, 0.86, 0.7]) { g.fillStyle = `rgba(243,240,228,${a * 0.5})`; g.beginPath(); g.ellipse(0, 0, rx * k, ry * k, 0, 0, 7); g.fill(); } g.restore(); }
  // fine scratches of old wiping
  g.lineWidth = 1; for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H, l = 40 + r() * 220; g.strokeStyle = `rgba(243,240,228,${0.006 + r() * 0.02})`; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - l * 0.09 - 4 + r() * 8, x + l, y - l * 0.2); g.stroke(); }
  const light = g.createRadialGradient(430, 700, 200, 540, 960, 1250); light.addColorStop(0, 'rgba(255,255,240,.030)'); light.addColorStop(0.5, 'rgba(0,0,0,0)'); light.addColorStop(1, 'rgba(0,10,8,.20)'); g.fillStyle = light; g.fillRect(0, 0, W, H);
  // the tooth: fine grain, specks two or three pixels wide, and slow patches where the board is worn
  const N = W * H, h = new Float32Array(N), rn = rng(3), white = new Float32Array(N); for (let i = 0; i < N; i++) white[i] = rn();
  const [sc, sg] = sheet(W / 24, H / 24), im = sg.createImageData(W / 24, H / 24); for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = rn() * 255; im.data[i + 3] = 255; } sg.putImageData(im, 0, 0);
  const [bc, bg] = sheet(W, H, { willReadFrequently: true }); bg.imageSmoothingQuality = 'high'; bg.drawImage(sc, 0, 0, W, H); const patch = bg.getImageData(0, 0, W, H).data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, a = (dx, dy) => white[((y + dy + H) % H) * W + ((x + dx + W) % W)];
    h[i] = a(0, 0) * 0.30 + (a(0, 0) + a(1, 0) + a(0, 1) + a(1, 1) + a(-1, 0) + a(0, -1)) * 0.17 + (patch[i * 4] / 255) * 0.42; }
  const sorted = Float32Array.from({ length: 60000 }, (_, i) => h[Math.floor(i * N / 60000)]).sort(), rank = (x) => { let a = 0, b = sorted.length; while (a < b) { const m = (a + b) >> 1; if (sorted[m] < x) a = m + 1; else b = m; } return a / sorted.length; };
  const lo = sorted[0], hi = sorted[sorted.length - 1], table = Array.from({ length: 2048 }, (_, i) => rank(lo + (hi - lo) * i / 2047));
  const px = new Uint8Array(g.getImageData(0, 0, W, H).data.buffer);
  for (let i = 0; i < N; i++) { const t = table[Math.max(0, Math.min(2047, Math.round((h[i] - lo) / (hi - lo) * 2047)))], j = i * 4, q = 0.985 + 0.03 * (1 - t); px[j] *= q; px[j + 1] *= q; px[j + 2] *= q; px[j + 3] = Math.round(t * 255); }
  return px;
}

/** board.show(marks, dust) gives a canvas with the finished board on it. */
export function board() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const gl = c.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true }); if (!gl) throw new Error('no webgl');
  const pr = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(pr, h); }
  gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const tex = (n, name) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, n === 1 ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, n === 1 ? gl.LINEAR : gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(gl.getUniformLocation(pr, name), n); };
  tex(0, 'marks'); tex(1, 'dust'); tex(2, 'slate'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, slate()); gl.viewport(0, 0, W, H);
  let old = null;
  return { canvas: c, show(marks, dust, key) {
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, marks);
    if (key === undefined || key !== old) { gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, dust); old = key; }
    gl.drawArrays(gl.TRIANGLES, 0, 3); return c;
  } };
}
