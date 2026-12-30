/*
 * GLSL for The Monolith (WebGL / GLSL 1 style, `glslVersion` left unset).
 * Every fragment shader ends with `tonemapping_fragment` then `colorspace_fragment`.
 * Built-ins (`position`, `normal`, `cameraPosition`, matrices) come from three's prefix.
 */

/** Pointer trail length (ring buffer of past pointer samples that carry the wake). */
export const TRAIL = 6;

/* -------------------------------------------------------------------------- */
/*  Glacier-glass core: chromatic Fresnel rim, an inner light filament and a  */
/*  slow caustic network. Additive, so it reads as light held inside glass.   */
/* -------------------------------------------------------------------------- */
export const coreVertex = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vPosL;

void main() {
  vPosL = position;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vPosW = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const coreFragment = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform vec3 uHalf;
uniform vec3 uGlacier;
uniform vec3 uChampagne;

varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vPosL;

void main() {
  vec3 N = normalize(vNormalW);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vPosW);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float edge = 1.0 - ndv;

  // Chromatic Fresnel: each channel bends at a slightly different power, a faint glacial fringe.
  vec3 fresnel = vec3(pow(edge, 2.4), pow(edge, 2.8), pow(edge, 3.3));
  vec3 rim = fresnel * mix(uGlacier, vec3(1.0), 0.25);

  vec3 q = vPosL / uHalf;
  // A vertical filament of light held in the glass, brightest at the core's middle.
  float filament = exp(-abs(q.x) * 9.0) * (0.55 + 0.45 * exp(-q.y * q.y * 2.2));
  // Caustic network drifting slowly upwards through the volume.
  vec2 c = vec2(q.x * 3.1 + q.z * 1.7, q.y * 2.3 - uTime * 0.05);
  float caustic = sin(c.x * 3.0 + sin(c.y * 4.0 + uTime * 0.21)) * sin(c.y * 3.6 + sin(c.x * 2.6 - uTime * 0.17));
  caustic = pow(abs(caustic), 5.0) * ndv;
  float body = 0.25 + 0.75 * exp(-q.y * q.y * 1.4);

  // The overhead vitrine strip and the side strips, caught on the glass.
  vec3 R = reflect(-V, N);
  float strip = smoothstep(0.9, 0.985, R.y) + 0.45 * smoothstep(0.93, 0.995, abs(R.x));

  // Smoked glass: mostly dark, light gathered at the rims, a quiet filament and caustics.
  vec3 color = rim * 0.95
    + uGlacier * (filament * 0.32 + caustic * 0.16) * body
    + uChampagne * caustic * 0.05
    + vec3(strip) * 0.42;

  gl_FragColor = vec4(color * uOpacity, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* -------------------------------------------------------------------------- */
/*  Mineral field. Every grain's three formations (inside the core, on the    */
/*  Möbius ribbon, on the halo) and the pointer parting live in the vertex    */
/*  shader; the CPU only writes uniforms.                                     */
/* -------------------------------------------------------------------------- */
export const fieldVertex = /* glsl */ `
#define TRAIL ${TRAIL}
attribute vec4 aRibbon;
attribute vec4 aSeed;

uniform float uTime;
uniform float uMotion;
uniform float uBloom;
uniform float uHalo;
uniform float uDust;
uniform float uOpacity;
uniform float uPixelRatio;
uniform float uSize;
uniform float uFocus;
uniform mat4 uCoreMatrix;
uniform mat3 uFieldTilt;
uniform vec3 uFieldCenter;
uniform float uFieldScale;
uniform vec3 uHaloCenter;
uniform float uHaloRadius;
uniform vec3 uPlaneNormal;
uniform vec3 uPointerPos;
uniform vec3 uPointerVel;
uniform float uPointerActive;
uniform vec4 uTrail[TRAIL];
uniform vec4 uTrailVel[TRAIL];
uniform vec3 uPearl;
uniform vec3 uSilver;
uniform vec3 uChampagne;
uniform vec3 uGlacier;

varying vec3 vColor;
varying float vAlpha;
varying float vSize;
varying float vBokeh;

const float TAU = 6.28318530718;
float gRim;

// Analytic curl of a trigonometric vector potential: divergence-free, so the wake swirls
// without clumping or tearing the field.
vec3 curl(vec3 p, float t) {
  return vec3(
    1.4 * cos(1.4 * p.y + t * 0.9) - 1.7 * cos(1.7 * p.z + t),
    1.5 * cos(1.5 * p.z + t * 0.6) - 1.6 * cos(1.6 * p.x - t),
    1.9 * cos(1.9 * p.x - t * 0.7) - 1.3 * cos(1.3 * p.y - t * 0.8)
  ) * 0.29;
}

// Act III: a sweeping half-twisted (Möbius) ribbon that flows slowly along itself.
vec3 ribbon(vec4 r, float t) {
  float theta = r.x + t * (0.04 + 0.018 * r.y);
  vec3 radial = vec3(cos(theta), 0.0, sin(theta));
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 center = radial * 2.0 + up * sin(theta * 2.0 + 0.7) * 0.32;
  float twist = theta * 0.5 + 0.6;
  vec3 across = radial * cos(twist) + up * sin(twist);
  vec3 through = up * cos(twist) - radial * sin(twist);
  float width = 0.66 * (0.72 + 0.28 * sin(theta * 3.0 + 1.3));
  return uFieldCenter + uFieldTilt * ((center + across * r.y * width + through * r.z * 0.055) * uFieldScale);
}

// Act IV: a tranquil orbital halo, with a sparse corona drifting wider.
vec3 halo(vec4 r, vec4 s, float t) {
  float theta = r.x + t * 0.03;
  float corona = step(0.8, s.w);
  float radius = uHaloRadius * (1.0 + r.z * 0.022 + corona * (0.2 + abs(r.y) * 0.9));
  return uHaloCenter + vec3(cos(theta) * radius, sin(theta) * radius, r.y * 0.05 + corona * r.z * 0.12);
}

// Parting: a clean radial opening around the pointer (measured in the plane facing the
// camera, so every grain visually under the cursor moves), a drag along the stroke and a
// curl wake that grows with pointer speed.
vec3 part(vec3 p, vec3 c, vec3 vel, float strength) {
  vec3 d = p - c;
  d -= uPlaneNormal * dot(d, uPlaneNormal);
  float dist2 = dot(d, d);
  float fall = exp(-dist2 * 5.0);
  float s = fall * strength;
  if (abs(s) < 0.002) return vec3(0.0);
  vec3 radial = d * inversesqrt(dist2 + 1e-5);
  vec3 tangent = cross(uPlaneNormal, radial);
  float speed = min(length(vel), 3.0);
  vec3 push = radial * 0.4;
  vec3 drag = tangent * clamp(dot(tangent, vel), -3.0, 3.0) * 0.09;
  vec3 swirl = curl(p * 2.4 + c, uTime) * speed * 0.06;
  gRim = max(gRim, fall * (1.0 - fall) * 4.0 * clamp(abs(strength), 0.0, 1.0));
  return (push + drag + swirl) * s;
}

void main() {
  float t = uTime * uMotion;
  vec3 core = (uCoreMatrix * vec4(position, 1.0)).xyz;
  float b = smoothstep(aSeed.z * 0.45, aSeed.z * 0.45 + 0.55, uBloom);
  float h = smoothstep(aRibbon.w * 0.35, aRibbon.w * 0.35 + 0.65, uHalo);

  vec3 p = mix(core, ribbon(aRibbon, t), b);
  // Grains arc out of the core instead of travelling in straight lines.
  p.y += sin(b * 3.14159265) * (aSeed.z - 0.5) * 0.9;
  p = mix(p, halo(aRibbon, aSeed, t), h);
  // Suspended in air: a whisper of drift once the field is free.
  p += curl(p * 0.8, t * 0.12) * 0.035 * b * uMotion;

  gRim = 0.0;
  vec3 disp = part(p, uPointerPos, uPointerVel, uPointerActive);
  for (int k = 0; k < TRAIL; k++) {
    vec4 tr = uTrail[k];
    vec4 tv = uTrailVel[k];
    float age = max(uTime - tr.w, 0.0);
    // The wake rises, holds, then springs back with one soft overshoot.
    float env = (1.0 - exp(-age * 14.0)) * exp(-age * 2.8) * cos(age * 4.2) * tv.w;
    disp += part(p, tr.xyz, tv.xyz, env) * 0.6;
  }
  // Saturate: overlapping wake samples never open the field wider than one clean parting.
  float reach = length(disp);
  disp *= inversesqrt(1.0 + reach * reach * 2.8);
  p += disp * b;

  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float depth = max(-mv.z, 0.1);
  float bokeh = step(0.97, aSeed.x);
  float defocus = clamp(abs(depth - uFocus) * 0.07, 0.0, 1.0);
  float base = mix(0.85, 2.2, aSeed.x * aSeed.x) + bokeh * 1.6 + defocus * 1.0;
  gl_PointSize = clamp(base * uSize * uPixelRatio / depth, 1.0, 6.0 * uPixelRatio);
  vSize = gl_PointSize;
  vBokeh = bokeh;

  vec3 tone = aSeed.y < 0.6 ? uPearl : (aSeed.y < 0.92 ? uSilver : uChampagne);
  float rim = clamp(gRim * b, 0.0, 1.0);
  vColor = mix(tone, uChampagne * 0.75 + uGlacier * 0.45, rim * 0.85) * (1.0 + rim * 1.1);

  float shimmer = 0.88 + 0.12 * sin(t * (0.35 + aSeed.w * 0.4) + aSeed.w * TAU);
  // Inside the closed core only a sparse third of the grains shows, as mineral inclusions.
  float visible = max(b, uDust * step(aSeed.w, 0.33) * (1.0 - b));
  vAlpha = uOpacity * visible * mix(0.5, 0.9, aSeed.w) * (1.0 - defocus * 0.45) * shimmer * (1.0 - bokeh * 0.5);
}
`;

export const fieldFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
varying float vSize;
varying float vBokeh;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float r = length(uv);
  // A crisp disc with a one-pixel soft edge; the rare bokeh grains get a brighter rim.
  float aa = 1.25 / max(vSize, 1.0);
  float disc = 1.0 - smoothstep(0.5 - aa, 0.5, r);
  float ring = smoothstep(0.3, 0.46, r) * disc;
  float shape = mix(disc, disc * 0.35 + ring * 0.8, vBokeh);
  if (shape * vAlpha < 0.004) discard;
  gl_FragColor = vec4(vColor * shape * vAlpha, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* -------------------------------------------------------------------------- */
/*  Sky dome: atmospheric depth mist, and the dawn horizon of Act IV.         */
/* -------------------------------------------------------------------------- */
export const skyVertex = /* glsl */ `
varying vec3 vDir;

void main() {
  vDir = position;
  gl_Position = projectionMatrix * viewMatrix * (modelMatrix * vec4(position, 1.0));
}
`;

export const skyFragment = /* glsl */ `
uniform float uDawn;
uniform float uHorizon;
uniform vec3 uVoid;
uniform vec3 uMist;
uniform vec3 uGlacier;
uniform vec3 uChampagne;

varying vec3 vDir;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec3 d = normalize(vDir);
  float el = d.y - uHorizon;
  // Cool mist around eye level, void above and below.
  vec3 color = mix(uVoid, uMist, exp(-el * el * 9.0));

  // Dawn, gathered behind the aperture (towards -z): a thin luminous line, a narrow band of
  // pale gold turning glacier blue above it, and a faint atmosphere. The sky stays dark.
  float az = atan(d.x, -d.z);
  float front = exp(-az * az * 10.0);
  float line = exp(-el * el * 12000.0);
  float band = exp(-el * el * 420.0) * smoothstep(-0.04, 0.008, el);
  float air = exp(-el * el * 40.0);
  vec3 tone = mix(uChampagne, uGlacier, smoothstep(0.0, 0.07, el));
  vec3 dawn = (uChampagne * line * 0.8 + tone * band * 0.075 + uGlacier * air * 0.006) * front;
  // Still, dark ground below the line holding a faint reflection.
  dawn += uChampagne * exp(-el * el * 900.0) * step(el, 0.0) * 0.03 * front;
  color += dawn * uDawn;

  // Dither so the near-black gradient never bands.
  color += (hash(gl_FragCoord.xy) - 0.5) * 0.0004;
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
