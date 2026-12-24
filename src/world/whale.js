import * as THREE from 'three';
import { COMMON } from './glsl.js';

const PROFILE = [[0, 0.06], [0.04, 0.5], [0.12, 0.98], [0.26, 1.34], [0.42, 1.36], [0.58, 1.04], [0.74, 0.6], [0.88, 0.29], [1, 0.15]];
const girth = (s) => { let i = 0; while (i < PROFILE.length - 2 && s > PROFILE[i + 1][0]) i++; const [a, b] = [PROFILE[i], PROFILE[i + 1]], t = (s - a[0]) / (b[0] - a[0]), u = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * (0.5 * t + 0.5 * u); };

/** A whale drawn the way the ground is drawn, in contour lines. It goes round the mountain and minds its own business. */
export function makeWhale(shared) {
  const pos = [], along = [], out = [], idx = [], L = 15, N = 64, M = 22;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const s = i / N, a = (j / M) * Math.PI * 2, r = girth(s), belly = Math.sin(a) < 0 ? 0.92 + 0.12 * Math.exp(-((s - 0.2) ** 2) / 0.02) : 0.86;
    pos.push((0.5 - s) * L, Math.sin(a) * r * belly - 0.18 * (1 - s), Math.cos(a) * r); along.push(s); out.push(0);
    if (i < N && j < M) { const k = i * (M + 1) + j; idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); }
  }
  // Fins: thin swept blades. root, direction of span, sweep, chord, thickness.
  const blade = (s0, y0, side, span, droop, sweep, chord) => {
    const base = pos.length / 3, n = 14, m = 8;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const t = i / n, a = (j / m) * Math.PI * 2, c = chord * (1 - t ** 1.7 * 0.86), x = (0.5 - s0) * L - t ** 1.25 * sweep + Math.cos(a) * c * 0.5;
      pos.push(x, y0 - droop * t + Math.sin(a) * 0.09 * (1 - t * 0.7), side * (0.1 + t * span)); along.push(s0); out.push(t);
      if (i < n && j < m) { const k = base + i * (m + 1) + j; idx.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); }
    }
  };
  for (const side of [1, -1]) { blade(0.985, 0, side, 2.5, -0.1, 1.5, 1.5); blade(0.27, -0.6, side, 4.2, 1.5, 2.1, 1.15); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('along', new THREE.Float32BufferAttribute(along, 1)); geo.setAttribute('out1', new THREE.Float32BufferAttribute(out, 1));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide, transparent: true,
    vertexShader: /* glsl */ `
      attribute float along, out1; uniform float uTime; varying float vS, vO; varying vec3 vW, vN;
      void main() {
        vec3 p = position; float beat = sin(uTime * 0.95 - along * 2.7);
        p.y += beat * along * along * 1.25 + (along < 0.5 ? sin(uTime * 0.4) * out1 * out1 * 0.7 : -cos(uTime * 0.95 - along * 2.7) * out1 * 0.35);
        vS = along; vO = out1; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: COMMON + /* glsl */ `
      uniform vec3 uCam; uniform float uFog; varying float vS, vO; varying vec3 vW, vN;
      void main() {
        vec3 N = normalize(vN), V = normalize(uCam - vW); float f = vO > 0.001 ? vO * 7.0 : vS * 34.0, w = fwidth(f), d = distance(uCam, vW);
        float line = (1.0 - smoothstep(0.4, 1.5, abs(fract(f - 0.5) - 0.5) / max(w, 1e-5))) * (1.0 - smoothstep(0.3, 0.7, w));
        float up = N.y * 0.5 + 0.5, rim = pow(1.0 - abs(dot(N, V)), 2.5);
        vec3 col = mix(vec3(0.03, 0.12, 0.19), vec3(0.16, 0.42, 0.52), up * up) + rim * vec3(0.20, 0.34, 0.36);
        col = mix(col, FOAM, line * 0.55);
        col = mix(col, water(vW.y - 5.0), 1.0 - exp(-pow(d * uFog, 1.6)));
        // Close to the camera only the contour lines remain, so it never hides the map.
        float solid = smoothstep(24.0, 50.0, d); gl_FragColor = vec4(mix(FOAM, col, solid), max(solid, (line * 0.5 + rim * 0.12) * smoothstep(4.0, 16.0, d)));
      }`
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  let th = 0;
  mesh.userData.swim = (dt, time) => {
    th += dt * 0.024; const r = 71 + Math.sin(time * 0.05) * 6, y = -19 + Math.sin(time * 0.037 + 1) * 6;
    mesh.position.set(Math.cos(th) * r, y, Math.sin(th) * r); mesh.rotation.set(0, -th - Math.PI / 2, 0); mesh.rotateZ(Math.cos(time * 0.037 + 1) * 0.12); mesh.rotateX(Math.sin(time * 0.21) * 0.07);
  };
  mesh.userData.at = (a) => { th = a; };
  return mesh;
}
