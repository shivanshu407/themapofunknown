// Colour and noise shared by every shader. Colours are written straight to the screen (sRGB), so they match the CSS.
export const COMMON = /* glsl */ `
precision highp float;
const vec3 PAPER = vec3(0.984, 0.965, 0.902);
const vec3 LAND  = vec3(0.949, 0.875, 0.655);
const vec3 INK   = vec3(0.063, 0.129, 0.169);
const vec3 FOAM  = vec3(0.918, 0.965, 0.961);
const vec3 PINK  = vec3(1.000, 0.541, 0.733);

// Water by depth: the tints of a bathymetric chart, shallow to abyss.
vec3 water(float y) {
  vec3 c = vec3(0.184, 0.525, 0.620);
  c = mix(c, vec3(0.106, 0.376, 0.502), smoothstep(0.0, -14.0, y));
  c = mix(c, vec3(0.059, 0.247, 0.376), smoothstep(-12.0, -28.0, y));
  c = mix(c, vec3(0.035, 0.145, 0.247), smoothstep(-26.0, -43.0, y));
  c = mix(c, vec3(0.016, 0.071, 0.133), smoothstep(-40.0, -62.0, y));
  return c;
}
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
`;
