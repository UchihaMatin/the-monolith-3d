/*
 * Geometry builders for The Monolith. Pure three.js, no React.
 *
 * Slabs are precision rounded boxes built with `ExtrudeGeometry` (a tiny-arc rectangle
 * extruded with a circular bevel, so all twelve edges carry the same fillet), then given
 * analytic normals: flat faces stay perfectly flat and every fillet shades as a true
 * curve, so the studio light strips draw a single razor-sharp highlight along each edge.
 */
import * as THREE from 'three';

const EPS = 0.00001;

export type SlabSpec = {
  width: number;
  height: number;
  depth: number;
  /** Fillet radius of every edge. */
  radius: number;
  /** Segments per fillet quarter (3 = crisp, 5 = silky). */
  segments: number;
};

function roundedRectShape(width: number, height: number, radius: number) {
  const shape = new THREE.Shape();
  const r = radius - EPS;
  shape.absarc(EPS, EPS, EPS, -Math.PI / 2, -Math.PI, true);
  shape.absarc(EPS, height - r * 2, EPS, Math.PI, Math.PI / 2, true);
  shape.absarc(width - r * 2, height - r * 2, EPS, Math.PI / 2, 0, true);
  shape.absarc(width - r * 2, EPS, EPS, 0, -Math.PI / 2, true);
  return shape;
}

/** Rounded box of exactly `width × height × depth`, centred on the origin, analytic normals. */
export function createSlabGeometry({ width, height, depth, radius, segments }: SlabSpec) {
  const r = Math.min(radius, width / 2, height / 2, depth / 2) - EPS;
  const geometry = new THREE.ExtrudeGeometry(roundedRectShape(width, height, r), {
    depth: depth - r * 2,
    bevelEnabled: true,
    bevelSegments: segments,
    steps: 1,
    bevelSize: r - EPS,
    bevelThickness: r,
    curveSegments: Math.max(1, Math.round(segments / 2)),
  });
  geometry.center();

  // Normal of a rounded box = direction from the inner (shrunk) box to the surface point.
  const ix = width / 2 - r;
  const iy = height / 2 - r;
  const iz = depth / 2 - r;
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    n.set(x - THREE.MathUtils.clamp(x, -ix, ix), y - THREE.MathUtils.clamp(y, -iy, iy), z - THREE.MathUtils.clamp(z, -iz, iz));
    if (n.lengthSq() < 1e-12) n.set(0, 0, Math.sign(z) || 1);
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  normal.needsUpdate = true;
  geometry.computeBoundingSphere();
  return geometry;
}

/* -------------------------------------------------------------------------- */
/*  Mineral field                                                             */
/* -------------------------------------------------------------------------- */

/** Deterministic PRNG: the field is composed, so it is the same sculpture on every visit. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type FieldData = {
  count: number;
  /** vec3 `position`: resting place inside the glass core (Act II), in core space. */
  core: Float32Array;
  /** vec4: angle on the ribbon, offset across the band, offset through it, halo stagger. */
  ribbon: Float32Array;
  /** vec4: size, tone, bloom stagger, corona selector. */
  seed: Float32Array;
};

/** Particles start inside a box (the glass core) and carry the parameters of their formations. */
export function buildFieldData(count: number, core: { width: number; height: number; depth: number }): FieldData {
  const rand = mulberry32(0x6d6f6e6f);
  const gauss = () => {
    let u = 0;
    while (u === 0) u = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
  };
  const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v);

  const coreAttr = new Float32Array(count * 3);
  const ribbon = new Float32Array(count * 4);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    coreAttr[i * 3] = (rand() - 0.5) * core.width * 0.82;
    coreAttr[i * 3 + 1] = (rand() - 0.5) * core.height * 0.92;
    coreAttr[i * 3 + 2] = (rand() - 0.5) * core.depth * 0.7;

    ribbon[i * 4] = rand() * Math.PI * 2;
    // Dense along the middle of the band, feathered towards its edges: a velvety ribbon.
    ribbon[i * 4 + 1] = clamp(gauss() * 0.42, -1, 1);
    ribbon[i * 4 + 2] = clamp(gauss(), -2.5, 2.5);
    ribbon[i * 4 + 3] = rand();

    seed[i * 4] = rand();
    seed[i * 4 + 1] = rand();
    seed[i * 4 + 2] = rand();
    seed[i * 4 + 3] = rand();
  }
  return { count, core: coreAttr, ribbon, seed };
}
