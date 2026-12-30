/*
 * Choreography of The Monolith: the five slabs, the glass core and the camera, each
 * defined as one composed pose per act. The frame loop blends the poses with the act
 * weights (sequential lerp / slerp), so every frame is a pure function of progress.
 *
 * Pose data is asset-agnostic: a Blender `.glb` with five meshes in the same order can be
 * driven by `composeSlab()` exactly like the procedural slabs.
 */
import * as THREE from 'three';
import type { ActWeights } from './timeline';

export type SlabKind = 'obsidian' | 'titanium';

export const SLAB_WIDTH = 1.4;
export const SLAB_DEPTH = 0.52;
export const SLAB_RADIUS = 0.06;

/** Bottom → top. Palindromic heights: two thin brushed-titanium bands in dark obsidian. */
export const SLABS: readonly { kind: SlabKind; height: number }[] = [
  { kind: 'obsidian', height: 1.18 },
  { kind: 'titanium', height: 0.34 },
  { kind: 'obsidian', height: 1.06 },
  { kind: 'titanium', height: 0.34 },
  { kind: 'obsidian', height: 1.18 },
];

/** The glacier-glass core hidden inside the stack. */
export const CORE = { width: 0.74, height: 3.5, depth: 0.3, radius: 0.05 } as const;

/** Act III ribbon and Act IV halo placement (world space). */
export const FIELD_CENTER = new THREE.Vector3(0, 0.1, 0);
export const HALO_CENTER = new THREE.Vector3(0, 0.2, -1.8);
export const HALO_RADIUS = 1.15;

type PoseDef = { p: [number, number, number]; r: [number, number, number]; s: number };

/** Three-quarter yaw of the closed monolith: it shows a side face, so edges catch the strips. */
const YAW = 0.32;
const STACK_HEIGHT = SLABS.reduce((sum, slab) => sum + slab.height, 0);

const stackY = SLABS.map((slab, i) => {
  const below = SLABS.slice(0, i).reduce((sum, s) => sum + s.height, 0);
  return -STACK_HEIGHT / 2 + below + slab.height / 2;
});

const HALF_PI = Math.PI / 2;

/** Per slab: [Act I, Act II, Act III, Act IV]. */
const SLAB_POSES: PoseDef[][] = SLABS.map((_, i) => {
  const y = stackY[i] ?? 0;
  const k = i - 2;
  return [
    // I — The Obsidian Monolith: five slabs joined into one still form.
    { p: [0, y, 0], r: [0, YAW, 0], s: 1 },
    // II — Precision Fracture: levitating apart along horizontal planes, twisting like a tower.
    { p: [[0.06, -0.1, 0, 0.1, -0.06][i] ?? 0, y + k * 0.3, 0], r: [k * 0.012, YAW + k * 0.16, k * 0.015], s: 1 },
    // III — Retreating into the periphery, behind the mineral field.
    (
      [
        { p: [-4.5, -2.3, -3], r: [0.25, 0.7, 0.35], s: 0.8 },
        { p: [-3.6, 2.2, -4.2], r: [-0.35, 1, -0.6], s: 0.95 },
        { p: [0.6, 3.5, -5.2], r: [0.55, -0.2, 0.12], s: 0.8 },
        { p: [4, 1.6, -3.8], r: [-0.25, -0.85, 0.5], s: 0.95 },
        { p: [4.6, -2.4, -2.8], r: [0.3, -0.55, -0.32], s: 0.8 },
      ] satisfies PoseDef[]
    )[i]!,
    // IV — The Horizon Aperture: titanium uprights, an obsidian lintel and a split threshold.
    (
      [
        { p: [-0.935, -2.363, -1], r: [HALF_PI, 0, 0], s: 1.32 },
        { p: [-1.22, 0.2, -1], r: [0, 0, HALF_PI], s: 3 },
        { p: [0, 3.06, -1], r: [HALF_PI, 0, 0], s: 2.45 },
        { p: [1.22, 0.2, -1], r: [0, 0, -HALF_PI], s: 3 },
        { p: [0.935, -2.363, -1], r: [HALF_PI, 0, 0], s: 1.32 },
      ] satisfies PoseDef[]
    )[i]!,
  ];
});

export type SlabPoseTable = { position: THREE.Vector3[]; quaternion: THREE.Quaternion[]; scale: number[] }[];

export function createSlabPoseTable(): SlabPoseTable {
  const euler = new THREE.Euler();
  return SLAB_POSES.map((acts) => ({
    position: acts.map(({ p }) => new THREE.Vector3(p[0], p[1], p[2])),
    quaternion: acts.map(({ r }) => new THREE.Quaternion().setFromEuler(euler.set(r[0], r[1], r[2]))),
    scale: acts.map(({ s }) => s),
  }));
}

export type StageLayout = {
  aspect: number;
  portrait: boolean;
  /** Fraction of the frame height / width the subject may use. */
  availH: number;
  availW: number;
  /** Act III periphery spread and ribbon scale. */
  spreadX: number;
  spreadY: number;
  fieldScale: number;
};

export function computeLayout(width: number, height: number): StageLayout {
  const aspect = width / Math.max(1, height);
  const portrait = aspect < 0.82;
  return {
    aspect,
    portrait,
    availH: portrait ? 0.78 : 0.86,
    availW: portrait ? 0.9 : 0.82,
    spreadX: portrait ? 0.5 : Math.min(1, aspect / 1.6),
    spreadY: portrait ? 1.2 : 1,
    fieldScale: portrait ? 0.78 : 1,
  };
}

/**
 * Blends a slab between its four act poses. Act III's periphery stretches with the frame.
 * Writes into `outPosition` / `outQuaternion` and returns the scale (zero allocation).
 */
export function composeSlab(
  table: SlabPoseTable,
  index: number,
  w: ActWeights,
  layout: StageLayout,
  outPosition: THREE.Vector3,
  outQuaternion: THREE.Quaternion,
  scratch: THREE.Vector3,
) {
  const pose = table[index]!;
  const [p1, p2, p3, p4] = pose.position as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const [q1, q2, q3, q4] = pose.quaternion as [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion, THREE.Quaternion];
  const [s1, s2, s3, s4] = pose.scale as [number, number, number, number];
  scratch.set(p3.x * layout.spreadX, p3.y * layout.spreadY, p3.z);
  outPosition.copy(p1).lerp(p2, w.split).lerp(scratch, w.bloom).lerp(p4, w.halo);
  outQuaternion.copy(q1).slerp(q2, w.split).slerp(q3, w.bloom).slerp(q4, w.halo);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(THREE.MathUtils.lerp(s1, s2, w.split), s3, w.bloom), s4, w.halo);
}

/* -------------------------------------------------------------------------- */
/*  Camera                                                                    */
/* -------------------------------------------------------------------------- */
type CameraDef = {
  look: [number, number, number];
  /** Subject box (width, height) the frame must hold, desktop / portrait. */
  subject: [number, number];
  subjectPortrait: [number, number];
  azimuth: number;
  elevation: number;
};

const CAMERA: [CameraDef, CameraDef, CameraDef, CameraDef] = [
  // I: low and still, the monolith centred in generous negative space.
  { look: [0, 0, 0], subject: [2.6, 6.2], subjectPortrait: [2.6, 6.2], azimuth: 0, elevation: -0.05 },
  // II: glides close to the luminous gap above the centre slab.
  { look: [0, 0.68, 0.05], subject: [1.7, 1.9], subjectPortrait: [1.7, 1.9], azimuth: 0.22, elevation: 0.04 },
  // III: lifts away to read the ribbon as a sculpture.
  { look: [0, 0.1, 0], subject: [6.6, 4.6], subjectPortrait: [3.6, 4.2], azimuth: -0.1, elevation: 0.2 },
  // IV: level and frontal, looking through the aperture at the dawn.
  { look: [0, 0.5, -1], subject: [4.3, 7], subjectPortrait: [4.3, 7], azimuth: 0, elevation: 0 },
];

export type CameraPose = { look: THREE.Vector3; distance: number; azimuth: number; elevation: number };

export const createCameraPose = (): CameraPose => ({ look: new THREE.Vector3(), distance: 14, azimuth: 0, elevation: 0 });

const fitDistance = (subject: [number, number], layout: StageLayout, tanHalfFov: number) =>
  Math.max(
    subject[1] / (2 * tanHalfFov * layout.availH),
    subject[0] / (2 * tanHalfFov * layout.aspect * layout.availW),
  );

/** Camera pose for the current weights (sequential blend I → II → III → IV). */
export function composeCamera(w: ActWeights, layout: StageLayout, tanHalfFov: number, out: CameraPose) {
  const [a, b, c, d] = CAMERA;
  const dist = (def: CameraDef) => fitDistance(layout.portrait ? def.subjectPortrait : def.subject, layout, tanHalfFov);
  const mix = THREE.MathUtils.lerp;
  const blend = (fa: number, fb: number, fc: number, fd: number) => mix(mix(mix(fa, fb, w.split), fc, w.bloom), fd, w.halo);
  out.look.set(
    blend(a.look[0], b.look[0], c.look[0], d.look[0]),
    blend(a.look[1], b.look[1], c.look[1], d.look[1]),
    blend(a.look[2], b.look[2], c.look[2], d.look[2]),
  );
  out.distance = blend(dist(a), dist(b), dist(c), dist(d));
  out.azimuth = blend(a.azimuth, b.azimuth, c.azimuth, d.azimuth);
  out.elevation = blend(a.elevation, b.elevation, c.elevation, d.elevation);
  return out;
}
