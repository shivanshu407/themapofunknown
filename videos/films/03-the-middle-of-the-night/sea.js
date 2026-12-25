// The sea and the points, drawn with WebGL on one hidden canvas.
// sea():    one flat ocean seen by one camera, from 130 m to 2,400 km. The same picture does the horizon, the climb, the map from orbit and the fall,
//           so there is no join between them. Swell, cloud and edge are noise that is fixed to the water, in octaves that fade in and out by their size on screen.
// points(): lights added together: a sharp core at full size and a wide glow at quarter size.
import { rng } from '/videos/kit/kit.js';
const W = 1080, H = 1920;

const QUAD = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const SEA = `#version 300 es
precision highp float; precision highp int;
uniform float foc, tau, mode, scan, bar, ripple, spill, sky0, ring, thin, grain, blurz, tex, alpha, vig;
uniform vec2 cs, shift, eye; uniform vec3 cam; uniform vec4 patchAt; uniform ivec2 noiseAt;
uniform vec4 hull; // the light on the water by the ship: x, y on screen, radius, strength
uniform sampler2D N, G, R1;
out vec4 o;
const vec3 WHITE = vec3(1.), PALE = vec3(.9333,.9608,.9529), FAR = vec3(.8118,.8627,.8627), NIGHT = vec3(.0157,.0275,.0392), BLACK = vec3(.0392,.0667,.0804), DEEP = vec3(.735,.815,.805);
vec4 oct(vec2 w, float k){ // one octave of noise with waves 2^k metres long
  float a = k * 2.4, c = cos(a), s = sin(a), L = exp2(k);
  float go = min(1.25 / sqrt(L), .55) * tau;
  vec2 u = mat2(c, s, -s, c) * w / (L * 32.) + vec2(fract(k * .618), fract(k * .377)) + vec2(go, go * .31) / 32.;
  return texture(N, u);
}
float pick(vec4 v, float k){ int i = int(mod(k, 4.)); return i == 0 ? v.x : i == 1 ? v.y : i == 2 ? v.z : v.w; }
vec2 water(vec2 w, float g){ // g: metres per pixel. x: soft light and shade. y: ripples, thin and dark, drawn out across the wind
  float l = log2(g), f = floor(l), s = 0., n = 0., rp = 0.; vec2 b1 = vec2(0.), b2 = vec2(0.);
  for (int i = 8; i >= 0; i--) { // the two largest only bend the ripples under them, so a ripple keeps its shape for as long as it is seen
    float k = f + float(i) + 4., p = k - l, m = smoothstep(3.2, 4.6, p) * (1. - smoothstep(9., 10., p)) * exp2((p - 7.) * .28);
    vec4 q = oct(w, k); s += pick(q, k) * m; n += m * m;
    float small = 1. - smoothstep(2., 5., k); if (small > 0. && i < 7) {
      float a = .5 + .35 * sin(k * 5.), c = cos(a), d = sin(a), L = exp2(k); vec2 u = mat2(c, d, -d, c) * (w + b1 + b2) * vec2(1., 1.9) / (L * 32.) + vec2(fract(k * .419), fract(k * .733)) + vec2(.21, .13) * tau * min(1.25 / sqrt(L), .55) / 32.;
      float v = pick(texture(N, u), k + 1.);
      rp += small * smoothstep(3., 4.4, p) * (1. - smoothstep(7.6, 9.6, p)) * exp2((p - 7.) * .16) * (.62 * (1. - smoothstep(0., .20, abs(v))) + .5 * smoothstep(-.02, -.5, v)) * smoothstep(-.45, .2, pick(q, k + 2.));
    }
    b2 = b1; b1 = q.zw * exp2(k) * .17;
  }
  return vec2(s / sqrt(n), rp);
}
float ragged(vec2 w, float g, float lo, float hi, float amp){ // the edge of the glow is rough at every size
  float s = 0.; for (float k = lo; k <= hi; k += 1.) s += pick(texture(N, w / (exp2(k) * 32.) + vec2(k * .173, k * .291)), k) * exp2(k) * amp * smoothstep(1.5, 3., k - log2(g));
  return s;
}
float rough(vec2 p, float s){ return texture(N, p / (s * 32.)).x + .5 * texture(N, p / (s * 15.) + .3).y + .25 * texture(N, p / (s * 7.) + .7).z; }
void main(){
  vec2 px = vec2(gl_FragCoord.x, ${H}. - gl_FragCoord.y);
  float row = floor(px.y / 6.);
  vec2 jx = px; jx.x += scan * (texture(G, vec2(row * .0137, .31)).x - .5) * 5.;
  vec2 q = (jx - vec2(540., 960.)) / foc;
  float dn = q.y * cs.x + cs.y, hor = cs.x > .001 ? (q.y + cs.y / cs.x) * foc : 1e5; // pixels under the horizon
  float t = cam.y / max(dn, 1e-5); vec2 w = cam.xz + t * vec2(q.x, cs.x - q.y * cs.y);
  float gx = t / foc, gz = gx / max(dn, 1e-4), g = max(sqrt(gx * gz), gz * .4);
  vec2 off = px - eye; float r = length(off);
  g *= 1. + blurz * r * .005; // small waves smear when the camera falls past them

  float on = 1e4;
  if (mode < .5) {              // the hard edge in front of the ship: a line on the water
    vec2 e = w - shift; float z = e.y - (144.6 - (e.x + 146.8) * .64966);
    z -= ragged(e * vec2(1., .55), gx, 1., 4., .62) + ragged(e, gx, 5., 6., .16); on = z / max(gz * 1.1, .001);
  } else if (mode < 1.5) {      // the patch: outline in 1,024 steps round the middle
    vec2 p = w - patchAt.xy; float c = cos(patchAt.z), s = sin(patchAt.z); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    float a = atan(-p.y, p.x) / 6.2831853, R = texture(R1, vec2(a + .5 / 1024., .5)).x * patchAt.w, d = length(p);
    float slope = clamp(R / (62000. + .5 * d), .42, 1.); // distance along the ray is longer than distance to the edge at the long ends
    on = ((R - d) * slope + ragged(w, gx, 8., 15., .2)) / gx;
  }
  float lit = clamp(on + .5, 0., 1.);

  // white water
  float v = (atan(q.y) + atan(cs.y, cs.x)) / .4473;
  vec3 c = mix(FAR, PALE, smoothstep(0., .12, v)); c = mix(c, WHITE, smoothstep(.12, 1., v));
  vec2 wa = water(w + vec2(8.5 * tau, 0.), g); float n = wa.x, near = clamp(v * 3., .25, 1.);
  c = mix(c, DEEP, clamp(tex * near * (.24 - n * .62), 0., .8));
  c = mix(c, DEEP * .93, clamp(ripple * near * wa.y, 0., .75));
  c = mix(c, DEEP, vig * smoothstep(350., 1350., length((px - vec2(540., 900.)) * vec2(1.25, .82))) );
  float h = length((px - hull.xy) * vec2(1., 2.6)) / hull.z; c += hull.w * exp(-h * h);
  // black water
  vec3 b = BLACK * (1. + .34 * n * near) + vec3(.05, .062, .062) * smoothstep(.35, 0., v) * step(mode, .5);
  b += vec3(.40, .45, .44) * exp(-max(-on, 0.) / 9.) * .34;
  if (mode > .5 && mode < 1.5) b = mix(b, NIGHT * 1.15, scan);
  c = mix(b, c, lit);

  // sky
  float night = smoothstep(-.5, .5, -hor);
  if (night > 0.) {
    vec3 s = NIGHT;
    if (sky0 > -400.) { // shot 11: white all the way up, and the dark coming down it
      float u = clamp(-hor / 700., 0., 1.); vec3 fog = mix(FAR, vec3(.957, .980, .973), smoothstep(0., .5, u)); fog = mix(fog, DEEP, clamp(.16 - .42 * rough(px * vec2(.42, 1.) + vec2(tau * 14., 0.), 300.), 0., .5) * smoothstep(0., .3, u) * .5);
      float y = sky0 + (texture(N, px * vec2(.4, 1.) / 9000.).x * 150. + texture(N, px * vec2(.5, 1.) / 3200. + .2).y * 46. + texture(N, px / 900.).z * 9.) * smoothstep(700., 380., sky0); s = mix(NIGHT, fog, clamp((px.y - y) / 1.5 + .5, 0., 1.));
    }
    c = mix(c, s, night);
  }

  // satellite rows
  if (scan > 0.) { float l = fract(px.y / 6.); c *= 1. - scan * .13 * smoothstep(.5, .62, l) * (1. - smoothstep(.9, 1., l)); c += scan * .012 * (texture(G, vec2(row * .0713, .77)).x - .5) + scan * .010 * step(l, .5) * (1. - lit); }
  if (bar > -100.) { float d = px.y - bar; float k = exp(-d * d / 7.), tail = d < 0. ? exp(d / 90.) : 0.; c = mix(c, c * vec3(.79, .84, .83), tail * lit * .75); c += k * vec3(.86, .93, .91) * mix(.55, 1., lit) + tail * .035 * (1. - lit); }

  // grain: moves on every frame
  float gr = texture(G, (px + vec2(noiseAt)) / (512. * 2.)).x + texture(G, (px.yx - vec2(noiseAt.yx)) / (512. * 2.)).y - 1.;
  c += gr * grain * (.35 + .65 * dot(c, vec3(.333)));

  float a = alpha;
  if (thin > 0.) a *= 1. - smoothstep(0., 1., (thin - r / 5200.) / .46); // under water the haze clears from the middle of the fall outwards
  if (ring >= 0.) { // going through the surface
    float e = r + 10. * rough(px, 120.) - ring; a = mix(1., a, clamp(.5 - e / 2., 0., 1.));
    c = mix(c, c * .90, smoothstep(110., 0., e) * step(0., e)); c += vec3(.5) * exp(-e * e / 26.); a = max(a, exp(-e * e / 26.));
  }
  if (spill > 0.) { // shot 11: white spreading from the light
    float an = atan(off.y, off.x); vec2 dir = off / max(r, 1.);
    float reach = 1. + .40 * texture(N, dir * .042 + .13).x + .22 * texture(N, dir * .085 + .4).y; float e = r + (70. * texture(N, px / 9600.).z + 34. * texture(N, px / 4200. + .4).w + 7. * texture(N, px / 1500.).x) * smoothstep(0., 500., spill) - spill * reach;
    a *= clamp(.5 - e / 1.5, 0., 1.); c = mix(c, vec3(1.), .8 * exp(-max(-e, 0.) / 40.));
  }
  c = clamp(c, 0., 1.); o = vec4(c * a, a);
}`;

const DOT = `#version 300 es
in vec2 a; in vec4 p; in float q; uniform vec2 size; uniform float wide; out vec2 u; out float b; flat out float rr;
void main(){ float r = wide > .5 ? p.z * 4.2 : p.z * 1.05 + 1.2; u = a; b = wide > .5 ? p.w : q; rr = r; vec2 s = (p.xy + a * r) / size * 2. - 1.; gl_Position = vec4(s.x, -s.y, 0., 1.); if (b <= 0.) gl_Position = vec4(9.); }`;
const DOTF = `#version 300 es
precision highp float; in vec2 u; in float b; flat in float rr; uniform float wide; out vec4 o;
void main(){ float d = length(u); if (d > 1.) discard; float e = 1. - d * d; o = vec4(wide > .5 ? b * (e * e * e * .30 + exp(-d * d * 22.) * .30) : b * mix(min(1., 1.25 * (1. - d)), 1.6 * e * e, smoothstep(3., 8., rr))); }`;
const MIX = `#version 300 es
precision highp float; uniform sampler2D A, B, G, N; uniform vec4 box; uniform float grain, lift, sheen, tau; uniform ivec2 noiseAt; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x, ${H}. - gl_FragCoord.y), uv = gl_FragCoord.xy / vec2(${W}., ${H}.);
  float glow = texture(B, uv).x * lift, core = texture(A, uv).x;
  vec2 d = max(max(box.xy - px, px - vec2(900., 1370.)), 0.); d += 26. * texture(N, px / 2600.).xy; float dim = mix(1., box.z, 1. - smoothstep(0., 1., length(d) / box.w));
  glow *= dim; core *= dim;
  vec3 dark = vec3(.0157, .0275, .0392), c = dark + (1. - dark) * (1. - exp(-(glow * 1.5 * vec3(.86, .97, .935) + core * 2.1))); // one exposure for all the light together, so it runs to white softly
  if (sheen > 0.) { // when everything is alight it is the white sea again, with the same slow light and shade
    vec2 m = px + vec2(46., -30.) * tau; float n = texture(N, m / 15000.).x + .7 * texture(N, (m.yx + 26. * tau) / 7600. + .3).y + .4 * texture(N, m / 3300. + .6).z;
    c *= mix(vec3(1.), vec3(.77, .845, .825), sheen * clamp(.18 - n * .85 + .55 * smoothstep(350., 1250., length((px - vec2(540., 800.)) * vec2(1.3, .85))), 0., .85));
  }
  float gr = texture(G, (px + vec2(noiseAt)) / (512. * 2.)).x + texture(G, (px.yx - vec2(noiseAt.yx)) / (512. * 2.)).y - 1.;
  c += gr * grain * (.35 + .65 * c.g); o = vec4(clamp(c, 0., 1.), 1.);
}`;

export function makeSea(outline) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float targets'); gl.getExtension('OES_texture_float_linear');
  const prog = (v, f, names) => {
    const p = gl.createProgram();
    for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    names.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return { p, set(o) { gl.useProgram(p); for (const [k, v] of Object.entries(o)) { if (!u[k]) continue; const [l, t] = u[k]; if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2f(l, ...v); else if (t === gl.FLOAT_VEC3) gl.uniform3f(l, ...v); else if (t === gl.FLOAT_VEC4) gl.uniform4f(l, ...v); else if (t === gl.INT_VEC2) gl.uniform2i(l, ...v); else gl.uniform1i(l, v); } } };
  };
  const sea = prog(QUAD, SEA, ['a']), dot = prog(DOT, DOTF, ['a', 'p', 'q']), mix = prog(QUAD, MIX, ['a']);
  const texture = (unit, w, h, data, fmt, wrap = gl.REPEAT) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt === 'f' ? gl.RGBA16F : fmt === 'r' ? gl.R32F : gl.RGBA8, w, h, 0, fmt === 'r' ? gl.RED : gl.RGBA, fmt === 'b' ? gl.UNSIGNED_BYTE : gl.FLOAT, data);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap); return t;
  };
  // 0: smooth noise that repeats after 32 waves, four different ones
  const S = 256, C = 32, noise = new Float32Array(S * S * 4), R = rng(3), fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let ch = 0; ch < 4; ch++) {
    const ang = Array.from({ length: C * C }, () => R() * 6.28318);
    const dotg = (ix, iy, x, y) => { const a = ang[(iy % C) * C + (ix % C)]; return Math.cos(a) * x + Math.sin(a) * y; };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = i / S * C, y = j / S * C, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fade(fx), v = fade(fy);
      const a = dotg(x0, y0, fx, fy) * (1 - u) + dotg(x0 + 1, y0, fx - 1, fy) * u, b = dotg(x0, y0 + 1, fx, fy - 1) * (1 - u) + dotg(x0 + 1, y0 + 1, fx - 1, fy - 1) * u;
      noise[(j * S + i) * 4 + ch] = (a * (1 - v) + b * v) * 1.5;
    }
  }
  texture(0, S, S, noise, 'f');
  const g8 = new Uint8Array(512 * 512 * 4); for (let i = 0; i < g8.length; i++) g8[i] = R() * 256; texture(1, 512, 512, g8, 'b');
  texture(2, 1024, 1, outline, 'r');
  const target = (unit, w, h) => { const t = texture(unit, w, h, null, 'f', gl.CLAMP_TO_EDGE), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { f, w, h, unit }; };
  const full = target(3, W, H), small = target(4, W / 4, H / 4);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const inst = gl.createBuffer(), va = gl.createVertexArray(), vb = gl.createVertexArray();
  gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(1, 1); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16); gl.vertexAttribDivisor(2, 1);
  const seat = (f) => { const h = Math.imul((f >> 1) + 17, 2654435761) >>> 0; return [h % 811, (h >>> 12) % 797]; };
  const DEF = { N: 0, G: 1, R1: 2, foc: 960 / Math.tan(20 * Math.PI / 180), tau: 0, mode: 0, scan: 0, bar: -999, spill: 0, sky0: -999, ring: -1, thin: 0, grain: 0.017, blurz: 0, tex: 0.2, ripple: 0.2, alpha: 1, vig: 0, shift: [0, 0], eye: [540, 960], hull: [0, 0, 1, 0], patchAt: [0, 0, 0, 1] };
  return {
    canvas,
    clear() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
    /** Draws the ocean over what is already there. */
    sea(frame, o) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.bindVertexArray(va); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      sea.set({ ...DEF, ...o, noiseAt: seat(frame) }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** data: x, y, radius, glow, core for each of n lights. box: left, top, how bright inside, feather. lift: more glow. sheen: slow light and shade over all of it. */
    points(frame, data, n, { box = [0, 0, 1, 1], grain = 0.02, lift = 1, sheen = 0, tau = 0 } = {}) {
      gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 5), gl.DYNAMIC_DRAW); gl.bindVertexArray(vb); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (const [t, wide] of [[full, 0], [small, 1]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.w, t.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); dot.set({ size: [W, H], wide }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.bindVertexArray(va); mix.set({ A: 3, B: 4, G: 1, N: 0, box, grain, lift, sheen, tau, noiseAt: seat(frame) }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}
