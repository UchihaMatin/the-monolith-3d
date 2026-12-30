/*
 * Shared, mutable state of one Monolith session, outside React.
 * DOM input handlers write it, the director loop integrates it, and the R3F frame loop
 * reads it. Nothing here ever triggers a React render during scroll or pointer interaction.
 */
import type { Quality } from './quality';

export type MonolithPhase = 'boot' | 'enter' | 'live';

export type PointerSignal = {
  /** Raw pointer in NDC (-1 … 1, y up). */
  x: number;
  y: number;
  /** Damped pointer (what the scene follows). */
  sx: number;
  sy: number;
  /** Damped NDC speed (units per second), drives the glass shimmer. */
  speed: number;
  /** 0 → 1 presence: recent mouse movement, or a finger on the glass. */
  active: number;
  /** A finger (or pen) is currently down. */
  down: boolean;
  /** performance.now() of the last movement. */
  movedAt: number;
  /** The pointer is a touch / pen (no hover). */
  touch: boolean;
};

export type MonolithRuntime = {
  phase: MonolithPhase;
  /** Where input wants the arc to be (0 → 1). */
  target: number;
  /** Damped progress: the single value every act is driven by. */
  progress: number;
  /** Touch flick inertia, in progress per second. */
  inertia: number;
  pointer: PointerSignal;
  /** Frames rendered by the WebGL scene (0 until it is on screen). */
  frames: number;
  reducedMotion: boolean;
  quality: Quality;
};

export const monolith: MonolithRuntime = {
  phase: 'boot',
  target: 0,
  progress: 0,
  inertia: 0,
  pointer: { x: 0, y: 0, sx: 0, sy: 0, speed: 0, active: 0, down: false, movedAt: -1e9, touch: false },
  frames: 0,
  reducedMotion: false,
  quality: 'high',
};

/** Starts a fresh session at Act I, emerging from atmospheric mist. */
export function resetMonolith(options: { quality: Quality; reducedMotion: boolean; touch: boolean }) {
  monolith.phase = 'boot';
  monolith.target = 0;
  monolith.progress = 0;
  monolith.inertia = 0;
  Object.assign(monolith.pointer, {
    x: 0,
    y: 0,
    sx: 0,
    sy: 0,
    speed: 0,
    active: 0,
    down: false,
    movedAt: -1e9,
    touch: options.touch,
  });
  monolith.frames = 0;
  monolith.reducedMotion = options.reducedMotion;
  monolith.quality = options.quality;
}
