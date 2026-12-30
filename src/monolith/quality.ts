/*
 * Device tiering for the WebGL scene. Deliberately free of three.js imports so capability
 * checks run before any 3D work begins.
 */
export type Quality = 'high' | 'medium' | 'low';

type NavigatorWithMemory = Navigator & { deviceMemory?: number };

export function detectQuality(): Quality {
  const nav = navigator as NavigatorWithMemory;
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 8;
  const narrow = window.matchMedia('(max-width: 767px)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (cores <= 2 || memory <= 2) return 'low';
  if (narrow || coarse) return cores <= 4 ? 'low' : 'medium';
  if (cores <= 4 || memory <= 4) return 'medium';
  return 'high';
}

export function isMobileViewport(): boolean {
  return window.matchMedia('(max-width: 767px)').matches || window.matchMedia('(pointer: coarse)').matches;
}

/** Caps WebGL pixel ratio: max 1.5 on desktop, always 1 on mobile/touch to save GPU fill-rate. */
export function resolveCanvasDpr(quality: Quality): number | [number, number] {
  if (isMobileViewport() || quality === 'low') return 1;
  return quality === 'high' ? [1, 1.5] : [1, 1.25];
}

export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
