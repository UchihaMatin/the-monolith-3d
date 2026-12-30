import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { monolith } from './runtime';
import { actWeights, createWeights, type ActWeights } from './timeline';
import { composeCamera, computeLayout, createCameraPose, type CameraPose, type StageLayout } from './poses';

const { damp } = THREE.MathUtils;

type Scratch = {
  weights: ActWeights;
  layout: StageLayout;
  pose: CameraPose;
  width: number;
  height: number;
  /** Damped pointer parallax (radians). */
  azimuth: number;
  elevation: number;
  /** 0 → 1 approach out of the fog when the scene enters. */
  approach: number;
};

/**
 * Architectural camera: each act frames its subject box cleanly centered in negative space.
 * Position is a pure function of the damped progress, plus a damped pointer parallax.
 */
export function CameraRig() {
  const scratch = useRef<Scratch | null>(null);

  useFrame((state, delta) => {
    const camera = state.camera;
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const s = (scratch.current ??= {
      weights: createWeights(),
      layout: computeLayout(1, 1),
      pose: createCameraPose(),
      width: 0,
      height: 0,
      azimuth: 0,
      elevation: 0,
      approach: 0,
    });
    const dt = Math.min(delta, 0.05);
    const { width, height } = state.size;
    if (width !== s.width || height !== s.height) {
      s.width = width;
      s.height = height;
      s.layout = computeLayout(width, height);
    }

    const w = actWeights(monolith.progress, s.weights);
    const pose = composeCamera(w, s.layout, Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), s.pose);
    const motion = monolith.reducedMotion ? 0 : 1;
    s.azimuth = damp(s.azimuth, monolith.pointer.sx * 0.035 * motion, 2, dt);
    s.elevation = damp(s.elevation, monolith.pointer.sy * 0.025 * motion, 2, dt);
    const entered = monolith.phase === 'enter' || monolith.phase === 'live';
    s.approach = monolith.reducedMotion ? (entered ? 1 : 0) : damp(s.approach, entered ? 1 : 0, 0.9, dt);

    const distance = pose.distance * (1 + (1 - s.approach) * 0.3);
    const azimuth = pose.azimuth + s.azimuth;
    const elevation = pose.elevation + s.elevation;
    camera.position.set(
      pose.look.x + distance * Math.sin(azimuth) * Math.cos(elevation),
      pose.look.y + distance * Math.sin(elevation),
      pose.look.z + distance * Math.cos(azimuth) * Math.cos(elevation),
    );
    camera.lookAt(pose.look);
  });

  return null;
}
