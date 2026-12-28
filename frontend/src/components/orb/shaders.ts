// GLSL for the orb. The surface is one swell (`field`) that both lifts the vertices and bends the glowing strata drawn on
// top, so lines, light and shape always move together.

// Simplex noise by Ian McEwan and Stefan Gustavson (Ashima Arts), MIT licence.
const NOISE = /* glsl */ `
vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  vec3 ns = 0.142857142857 * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

const SWELL = /* glsl */ `
uniform float uTime;
uniform float uAgitation; // 0 calm, 1 alarmed
uniform vec3 uPointer;    // where the cursor touches the unit sphere, in the orb's own space
uniform float uHover;     // 0 to 1

float field(vec3 p) {
  float t = uTime * 0.2;
  float broad = snoise(p * vec3(0.95, 1.35, 0.95) + vec3(0.0, t, t * 0.6));
  float fine = snoise(p * 2.1 + vec3(t * 1.2, broad * 0.7, -t));
  return broad * 0.68 + fine * 0.32;
}

float lift(vec3 p) {
  float d = distance(p, uPointer);
  float near = exp(-d * d * 4.5) * uHover;
  float ripple = sin(d * 17.0 - uTime * 4.0) * exp(-d * d * 3.2) * uHover;
  float nerve = uAgitation * snoise(p * 3.1 + uTime * 0.7);
  return field(p) * (0.13 + uAgitation * 0.03) + near * 0.1 + ripple * 0.016 + nerve * 0.03;
}
`;

export const surfaceVertex = /* glsl */ `
${NOISE}
${SWELL}
varying vec3 vDir;
varying vec3 vNormalView;
varying vec3 vView;
varying float vLift;

vec3 surface(vec3 dir) { return dir * (1.0 + lift(dir)); }

void main() {
  vec3 dir = normalize(position);
  vec3 tangent = normalize(cross(abs(dir.y) > 0.98 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), dir));
  vec3 bitangent = cross(dir, tangent);
  const float E = 0.02;
  vec3 p = surface(dir);
  vec3 a = surface(normalize(dir + tangent * E));
  vec3 b = surface(normalize(dir + bitangent * E));
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  vDir = dir;
  vLift = lift(dir);
  vNormalView = normalize(normalMatrix * cross(a - p, b - p));
  vView = -view.xyz;
  gl_Position = projectionMatrix * view;
}
`;

export const surfaceFragment = /* glsl */ `
precision highp float;
uniform vec3 uAlarm;
uniform float uAgitation;
uniform float uTime;
uniform float uDim;
uniform float uDetail; // fewer strata on a small orb, or they turn into noise
varying vec3 vDir;
varying vec3 vNormalView;
varying vec3 vView;
varying float vLift;

const vec3 DEEP = vec3(0.0035, 0.0145, 0.0100);
const vec3 EMERALD = vec3(0.032, 0.480, 0.300);
const vec3 MINT = vec3(0.330, 0.860, 0.610);
const vec3 NEON = vec3(0.160, 1.000, 0.480);

// An anti-aliased line wherever s crosses a whole number
float stratum(float s, float width) {
  float d = abs(fract(s - 0.5) - 0.5);
  float w = fwidth(s);
  return smoothstep(w * (width + 1.0), w * width * 0.35, d) * (1.0 - smoothstep(0.32, 0.7, w));
}

void main() {
  vec3 n = normalize(vNormalView);
  vec3 v = normalize(vView);
  float facing = clamp(dot(n, v), 0.0, 1.0);
  float rim = pow(1.0 - facing, 4.5);

  vec3 key = normalize(vec3(-0.55, 0.75, 0.65));
  vec3 fill = normalize(vec3(0.8, -0.35, 0.3));
  float light = max(dot(n, key), 0.0);
  float back = max(dot(n, fill), 0.0);
  float gloss = pow(max(dot(n, normalize(key + v)), 0.0), 150.0);
  float softGloss = pow(max(dot(n, normalize(fill + v)), 0.0), 18.0);

  float crest = smoothstep(0.0, 0.13, vLift);
  float trough = smoothstep(0.02, -0.12, vLift);

  // Strata: latitude lines carried along by the swell, bunching on slopes and opening out on crests
  float s = (vDir.y * 11.0 + vLift * 30.0) * uDetail;
  float wide = stratum(s, 1.15);
  float thin = stratum(s * 3.0 + 0.5, 0.45);

  vec3 glow = mix(EMERALD, MINT, clamp(crest * 0.75 + light * 0.45, 0.0, 1.0));
  glow = mix(glow, NEON, smoothstep(0.1, 0.19, vLift) * 0.45);
  float heat = uAgitation * smoothstep(-0.02, 0.12, vLift);
  glow = mix(glow, uAlarm, heat);

  // The body stays nearly black, so the lit strata and the highlights carry the form
  vec3 color = DEEP * (0.5 + light * 1.6);
  color += mix(EMERALD, uAlarm, heat * 0.6) * (pow(light, 3.0) * 0.115 + crest * light * 0.05 + back * 0.012);
  color *= 1.0 - trough * 0.6;
  color += glow * wide * (0.07 + pow(light, 1.4) * 0.8 + rim * 0.3 + back * 0.08);
  color += glow * thin * (0.012 + light * light * 0.17);
  color += mix(MINT, uAlarm, uAgitation * 0.45) * rim * 0.2;
  color += vec3(0.55, 1.0, 0.80) * gloss * 0.24 + EMERALD * softGloss * 0.06;

  gl_FragColor = vec4(pow(color, vec3(0.4545)) , uDim);
}
`;

// Fine droplets drifting just above the surface
export const mistVertex = /* glsl */ `
${NOISE}
${SWELL}
attribute float aSeed;
uniform float uPixel;
varying float vAlpha;
varying float vSeed;

void main() {
  vec3 dir = normalize(position);
  float a = uTime * (0.025 + aSeed * 0.05);
  dir.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * dir.xz;
  float height = 0.035 + pow(aSeed, 3.0) * 0.42;
  vec3 p = dir * (1.0 + lift(dir) + height + 0.02 * sin(uTime * 0.7 + aSeed * 40.0));
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  float facing = dot(normalize(normalMatrix * dir), normalize(-view.xyz));
  vAlpha = smoothstep(-0.35, 0.25, facing) * (0.75 - height) * (0.45 + 0.55 * sin(uTime * (0.5 + aSeed) + aSeed * 60.0));
  vSeed = aSeed;
  gl_PointSize = uPixel * (1.1 + aSeed * 1.7) * (6.0 / -view.z);
  gl_Position = projectionMatrix * view;
}
`;

export const mistFragment = /* glsl */ `
precision highp float; // the same as in the vertex shader, because they share uniforms
uniform vec3 uAlarm;
uniform float uAgitation;
uniform float uDim;
varying float vAlpha;
varying float vSeed;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float disc = smoothstep(0.5, 0.12, d);
  vec3 color = mix(vec3(0.43, 0.91, 0.72), uAlarm, uAgitation * step(0.45, vSeed));
  gl_FragColor = vec4(color, disc * max(vAlpha, 0.0) * 0.85 * uDim);
}
`;
