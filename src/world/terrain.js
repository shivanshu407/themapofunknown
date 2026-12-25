import * as THREE from 'three';
import { COMMON } from './glsl.js';
import { depthOf } from './height.js';

export const MAJOR_YEARS = [10, 25, 50, 100, 250, 500, 1000, 2000];

/** The ground. Its shape is worked out in a worker, so the page stays responsive while people draw their loop. */
export function makeTerrain(shared, sites, light, ready) {
  const geo = new THREE.BufferGeometry();
  const fill = ({ pos, nor, lit, idx }) => {
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('lit', new THREE.BufferAttribute(lit, 1));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    ready?.();
  };
  const job = { rings: light ? 220 : 330, segs: light ? 520 : 900, sites };
  try {
    const w = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = (e) => { fill(e.data); w.terminate(); };
    w.onerror = () => { w.terminate(); import('./ground.js').then((m) => fill(m.buildGround(job))); };
    w.postMessage(job);
  } catch { import('./ground.js').then((m) => fill(m.buildGround(job))); }

  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uMajor: { value: MAJOR_YEARS.map(depthOf) } },
    vertexShader: /* glsl */ `
      attribute float lit; varying vec3 vP; varying vec3 vN; varying float vLit;
      void main() { vP = position; vN = normal; vLit = lit; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: COMMON + /* glsl */ `
      uniform float uTime, uFog, uPulse; uniform vec3 uCam, uFocus; uniform float uMajor[8]; uniform float uFocusOn;
      varying vec3 vP; varying vec3 vN; varying float vLit;
      float line(float v, float width) { float w = fwidth(v); return 1.0 - smoothstep(width - 0.6, width + 0.6, abs(v) / max(w, 1e-5)); }
      float caustic(vec2 p) {
        float a = vnoise(p + uTime * 0.21), b = vnoise(p * 1.7 - uTime * 0.17 + 9.0);
        return pow(1.0 - abs(a - b) * 1.6, 9.0);
      }
      void main() {
        vec3 N = normalize(vN);
        float y = vP.y, dist = distance(uCam, vP);
        float shade = dot(N, normalize(vec3(-0.45, 0.72, 0.38)));
        float side = dot(N, normalize(uCam - vP));
        vec3 col;
        float step1 = y > 0.0 ? 1.0 : 1.5;
        float f = y / step1, cell = fract(f - 0.5) - 0.5;
        float dens = fwidth(f);
        float minor = (1.0 - smoothstep(0.35, 1.35, abs(cell) / max(dens, 1e-5))) * (1.0 - smoothstep(0.22, 0.5, dens));
        if (y > 0.0) {
          col = mix(LAND, PAPER, smoothstep(1.0, 10.0, y) * 0.55) * (0.80 + 0.26 * shade);
          col = mix(col, vec3(0.60, 0.45, 0.22), minor * 0.55);
          col = mix(col, INK, line(y, 1.3) * 0.9);
        } else {
          col = water(y - 2.0) * (0.50 + 0.90 * max(shade, 0.0));
          float near = exp(-dist * 0.010);
          float lines = minor * (0.13 + 0.30 * near);
          for (int i = 0; i < 8; i++) lines = max(lines, line(y - uMajor[i], 1.25) * (0.42 + 0.35 * near));
          col += caustic(vP.xz * 0.42) * smoothstep(-15.0, -1.0, y) * 0.20 * vec3(0.8, 1.0, 0.98);
          float glow = vLit;
          float d = distance(vP, uFocus);
          float ring = uFocusOn * (exp(-d * d / 60.0) * 0.8 + exp(-pow(d - uPulse * 26.0, 2.0) * 0.9) * (1.0 - uPulse) * 0.7);
          glow += ring;
          vec3 lamp = vec3(0.55, 0.90, 0.92);
          col += lamp * glow * (0.10 + 0.16 * max(side, 0.0));
          col = mix(col, FOAM, clamp(lines * (0.75 + glow * 0.9), 0.0, 1.0));
          // Reading one mystery: its lamp is the brightest thing around.
          col *= mix(1.0, 0.50 + 0.62 * exp(-d * d / 420.0), uFocusOn);
          float fog = 1.0 - exp(-pow(dist * uFog, 1.6));
          col = mix(col, water(mix(y, uCam.y, 0.35) - 5.0), fog);
          // The chart runs out before the world does.
          col = mix(col, water(-62.0), smoothstep(98.0, 160.0, length(vP.xz)));
        }
        col += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  return mesh;
}

/** Everything behind the mountain: paper sky, the waterline, and water that darkens as you look down. */
export function makeBackdrop(shared) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uInv: { value: new THREE.Matrix4() }, uFwd: { value: new THREE.Vector3() } },
    depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vS; void main() { vS = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
    fragmentShader: COMMON + /* glsl */ `
      uniform mat4 uInv; uniform vec3 uCam, uFwd; uniform float uCut, uTime; varying vec2 vS;
      void main() {
        vec4 h = uInv * vec4(vS, 0.5, 1.0); vec3 d = normalize(h.xyz / h.w - uCam);
        // Where this line of sight crosses the plane through the island: a cutaway, like a drawing in an atlas.
        float along = max(dot(d.xz, uFwd.xz), 0.02);
        float reach = max(-dot(uCam.xz, uFwd.xz), 30.0);
        float y = uCam.y + d.y / along * reach;
        float yw = mix(-62.0, y, uCut);
        vec3 col = water(yw - 4.0);
        // Shafts of daylight that die out going down.
        float a = atan(d.x, d.z) * 13.0;
        float shaft = vnoise(vec2(a + yw * 0.05, uTime * 0.05)) * vnoise(vec2(a * 2.3 - yw * 0.04, 4.0 - uTime * 0.07));
        col += vec3(0.45, 0.72, 0.70) * shaft * smoothstep(-34.0, 0.0, yw) * 0.34 * uCut;
        float w = fwidth(y);
        float sky = smoothstep(-w, w, y) * uCut;
        col = mix(col, PAPER, sky);
        col = mix(col, INK, (1.0 - smoothstep(0.6, 1.8, abs(y) / w)) * uCut * 0.85);
        col += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}
