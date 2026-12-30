/*
 * The four-act arc on one continuous progress line (0 → 1). Every morph, light and camera
 * move is a pure function of the damped progress, so scrolling back rewinds it like film.
 *
 *   Act I   0.00 → 0.25  The Obsidian Monolith
 *   Act II  0.25 → 0.52  Precision Fracture
 *   Act III 0.52 → 0.78  The Living Mineral Field
 *   Act IV  0.78 → 1.00  The Horizon Aperture
 *
 * Pure math (no three.js): shared by the DOM director and the R3F frame loop.
 */
export const ACT_COUNT = 4;

/** Where each act begins on the progress line. */
export const ACT_STARTS = [0, 0.25, 0.52, 0.78] as const;

/** The composed rest pose of each act: the progress rail and keyboard jump here. */
export const ACT_ANCHORS = [0, 0.4, 0.66, 1] as const;

export function clamp01(x: number) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export type ActWeights = {
  /** Act I → II: the slabs separate around the glass core. */
  split: number;
  /** Act II → III: the slabs retreat, the core blooms into the field. */
  bloom: number;
  /** Act III → IV: the field settles into a halo, the slabs form the aperture. */
  halo: number;
};

export const createWeights = (): ActWeights => ({ split: 0, bloom: 0, halo: 0 });

/** Overlapping smoothstep transitions: there is never a hard cut between acts. */
export function actWeights(p: number, out: ActWeights): ActWeights {
  out.split = smoothstep(0.14, 0.36, p);
  out.bloom = smoothstep(0.44, 0.64, p);
  out.halo = smoothstep(0.72, 0.92, p);
  return out;
}

export function actIndex(p: number) {
  if (p < ACT_STARTS[1]) return 0;
  if (p < ACT_STARTS[2]) return 1;
  if (p < ACT_STARTS[3]) return 2;
  return 3;
}

/** 0–1 fill of segment `i` of the four-segment progress rail. */
export function segmentFill(p: number, i: number) {
  const start = ACT_STARTS[i] ?? 0;
  const end = ACT_STARTS[i + 1] ?? 1;
  return clamp01((p - start) / (end - start));
}
