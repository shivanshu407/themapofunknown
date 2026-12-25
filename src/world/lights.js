import * as THREE from 'three';
import { COMMON } from './glsl.js';
import { heightAt } from './height.js';

const STATUS = { open: 0, disputed: 1, framing: 2, claimed: 3 };

/** One point of light for every mystery. How it burns says what kind of unknown it is. */
export function makeLights(shared, qs) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(qs.flatMap((q) => q.pos)), 3));
  geo.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(qs.map((q) => STATUS[q.status])), 1));
  geo.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(qs.map((_, i) => (i * 0.618) % 1)), 1));
  geo.setAttribute('state', new THREE.BufferAttribute(new Float32Array(qs.length), 1)); // 0 rest, 1 hovered, 2 chosen; +0.5 seen before
  const mat = new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float kind, seed, state; uniform float uPx, uTime; uniform vec3 uCam; varying float vK, vS, vT, vFade;
      void main() {
        vK = kind; vS = seed; vT = state;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float d = -mv.z;
        vec2 o = normalize(position.xz);
        // Lights on the far side of the mountain are out of sight.
        float facing = dot(o, normalize(uCam.xz - position.xz * 0.6));
        vFade = max(smoothstep(-0.25, 0.1, facing), step(60.0, uCam.y));
        float big = floor(state + 0.01) >= 1.0 ? 1.45 : 1.0;
        gl_PointSize = clamp(1500.0 / d, 25.0, 70.0) * uPx * big;
        gl_Position = projectionMatrix * mv; gl_Position.z -= 0.0016 * gl_Position.w;
      }`,
    fragmentShader: COMMON + /* glsl */ `
      uniform float uTime; varying float vK, vS, vT, vFade;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p), aa = fwidth(r);
        float breath = 0.5 + 0.5 * sin(uTime * (0.7 + vS * 0.5) + vS * 40.0);
        if (vK > 0.5 && vK < 1.5) breath *= step(0.28, vnoise(vec2(uTime * 2.6, vS * 90.0)));
        vec3 col = vK > 2.5 ? PINK : vec3(0.80, 0.97, 0.95);
        float core = 1.0 - smoothstep(0.19 - aa, 0.19 + aa, r);
        float ring = 1.0 - smoothstep(aa * 1.0, aa * 2.2, abs(r - 0.30));
        float halo = pow(max(0.0, 1.0 - r), 2.6) * (0.46 + 0.40 * breath);
        float a = halo;
        if (vK > 1.5 && vK < 2.5) a = max(a, ring); else a = max(a, core);
        if (vK > 2.5) a = max(a, ring * 0.9);
        float chosen = step(1.9, vT), hover = step(0.9, vT);
        a = max(a, (1.0 - smoothstep(aa * 0.7, aa * 1.9, abs(r - 0.56 - 0.05 * breath * chosen))) * hover);
        if (a * vFade < 0.01) discard;
        gl_FragColor = vec4(col, a * vFade);
      }`
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.renderOrder = 5;
  return pts;
}

/** Marine snow: specks that wrap around the camera, so there is always some nearby to give a sense of movement. */
export function makeSnow(shared, count) {
  const geo = new THREE.BufferGeometry(), p = new Float32Array(count * 3);
  for (let i = 0; i < p.length; i++) p[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime, uPx; uniform vec3 uCam; varying float vA;
      void main() {
        const float B = 74.0;
        vec3 q = position * B + vec3(sin(uTime * 0.11 + position.z * 40.0) * 1.4, -uTime * (0.22 + position.x * 0.3), cos(uTime * 0.09 + position.x * 50.0) * 1.4);
        q = mod(q - uCam, B) - B * 0.5 + uCam;
        vec4 mv = viewMatrix * vec4(q, 1.0); float d = -mv.z;
        vA = smoothstep(37.0, 14.0, d) * smoothstep(1.0, 5.0, d) * smoothstep(0.0, -3.0, q.y) * (0.25 + position.y * 0.5);
        gl_PointSize = clamp((26.0 + 40.0 * position.x) / d, 1.0, 7.0) * uPx; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: COMMON + `varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.4, 1.0, r)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(FOAM, a); }`
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 6;
  return pts;
}

const TAU = Math.PI * 2;
export const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/** A path between two mysteries that goes round the mountain, never through it. */
export function pathBetween(a, b, n = 48) {
  const ta = Math.atan2(a[2], a[0]), ra = Math.hypot(a[0], a[2]), rb = Math.hypot(b[0], b[2]);
  const dt = turn(ta, Math.atan2(b[2], b[0])), out = [];
  const lift = 2.2 + Math.abs(dt) * 5 + Math.hypot(ra - rb, a[1] - b[1]) * 0.05;
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = Math.sin(Math.PI * t), th = ta + dt * t, r = ra + (rb - ra) * t + s * lift * 0.9;
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    out.push(new THREE.Vector3(x, a[1] + (b[1] - a[1]) * t + s * lift * 0.45, z));
  }
  // Rise over the ground where it is in the way, then iron out the kinks that leaves.
  const need = out.map((p, i) => heightAt(p.x, p.z) + 1.3 * Math.min(1, Math.sin((Math.PI * i) / n) * 5));
  for (let k = 0; k < 14; k++) {
    for (let i = 1; i < n; i++) out[i].y = Math.max(out[i].y, need[i]);
    if (k < 13) { const y = out.map((p) => p.y); for (let i = 1; i < n; i++) out[i].y = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4; }
  }
  for (const p of out) p.y = Math.min(p.y, -0.9);
  return new THREE.CatmullRomCurve3(out);
}

/** A trail drawn as a thin ribbon of constant width on screen. `dash` trails flow towards their far end. */
export function makeTrail(shared, curve, { color, dash, width = 1.5, opacity = 1 }) {
  const R = 0.1, len = curve.getLength(), geo = new THREE.TubeGeometry(curve, Math.max(24, Math.round(len * 1.1)), R, 5);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uCol: { value: new THREE.Color(color).convertLinearToSRGB() }, uLen: { value: len }, uGrow: { value: 0 }, uDash: { value: dash ? 1 : 0 }, uW: { value: width }, uAlpha: { value: opacity }, uHot: { value: 0 } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uW, uHot, uPxWorld; varying float vT, vD;
      void main() {
        vec3 c = position - normal * ${R.toFixed(2)}; vec4 mv = modelViewMatrix * vec4(c, 1.0);
        vec3 p = c + normal * (-mv.z) * uPxWorld * (uW + uHot * 1.2) * 0.5;
        vT = uv.x; vD = -mv.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); gl_Position.z -= 0.0008 * gl_Position.w;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; uniform vec3 uCol; uniform float uLen, uGrow, uDash, uTime, uAlpha, uHot; varying float vT, vD;
      void main() {
        if (vT > uGrow) discard;
        float a = uAlpha;
        if (uDash > 0.5) { float s = fract(vT * uLen / 1.7 - uTime * 0.55); a *= (0.42 + uHot * 0.4) + 0.55 * smoothstep(0.55, 0.62, s); }
        gl_FragColor = vec4(uCol, a);
      }`
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 4; m.userData.path = curve.getPoints(40);
  return m;
}

/** Slow currents along every link on the map, as drifting specks: the whole web, felt more than seen. */
export function makeCurrents(shared, pairs, per) {
  const from = [], to = [], ph = [];
  pairs.forEach(([a, b], e) => {
    const ta = Math.atan2(a[2], a[0]), dt = turn(ta, Math.atan2(b[2], b[0]));
    for (let i = 0; i < per; i++) { from.push(ta, Math.hypot(a[0], a[2]), a[1]); to.push(dt, Math.hypot(b[0], b[2]), b[1]); ph.push((i / per + e * 0.137) % 1); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(from), 3));
  geo.setAttribute('to', new THREE.BufferAttribute(new Float32Array(to), 3));
  geo.setAttribute('ph', new THREE.BufferAttribute(new Float32Array(ph), 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec3 to; attribute float ph; uniform float uTime, uPx; uniform vec3 uCam; varying float vA;
      void main() {
        float span = 12.0 + abs(to.x) * 26.0, t = fract(ph + uTime / span / 2.4), s = sin(3.14159 * t);
        float th = position.x + to.x * t, lift = 2.2 + abs(to.x) * 5.0;
        float r = mix(position.y, to.y, t) + s * (lift * 1.1 + 1.5), y = min(mix(position.z, to.z, t) + s * lift * 0.5 + 0.8, -1.0);
        vec3 p = vec3(cos(th) * r, y, sin(th) * r); vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z;
        float facing = dot(normalize(p.xz), normalize(uCam.xz - p.xz * 0.6));
        vA = s * 0.55 * smoothstep(3.0, 12.0, d) * max(smoothstep(-0.2, 0.2, facing), step(60.0, uCam.y));
        gl_PointSize = clamp(150.0 / d, 1.4, 3.6) * uPx; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: COMMON + `varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.5, 1.0, r)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(0.62, 0.90, 0.92, a); }`
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3;
  return pts;
}

/** Announced answers send a thin column of sparks up towards the surface. */
export function makeRising(shared, qs) {
  const per = 60, p = [], ph = [];
  qs.forEach((q) => { for (let i = 0; i < per; i++) { p.push(...q.pos); ph.push(i / per); } });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  geo.setAttribute('ph', new THREE.BufferAttribute(new Float32Array(ph), 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float ph; uniform float uTime, uPx; uniform vec3 uCam; varying float vA;
      void main() {
        float t = fract(ph + uTime * 0.035); vec3 q = position; float w = t * 9.0 + ph * 50.0;
        q.xz += vec2(sin(w), cos(w * 1.13)) * (0.15 + t * 0.7); q.y = mix(position.y, -0.4, t);
        vec4 mv = viewMatrix * vec4(q, 1.0); float d = -mv.z;
        float facing = dot(normalize(position.xz), normalize(uCam.xz - position.xz * 0.6));
        vA = (1.0 - t) * smoothstep(0.0, 0.05, t) * 0.9 * max(smoothstep(-0.2, 0.2, facing), step(60.0, uCam.y));
        gl_PointSize = clamp(210.0 / d, 1.6, 5.0) * uPx; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: COMMON + `varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.4, 1.0, r)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(PINK, a); }`
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 4;
  return pts;
}
