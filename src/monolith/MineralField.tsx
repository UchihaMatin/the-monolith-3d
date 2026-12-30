import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Quality } from './quality';
import { monolith } from './runtime';
import { stage } from './scene-state';
import { actWeights, createWeights, type ActWeights } from './timeline';
import { buildFieldData } from './geometry';
import { computeLayout, CORE, FIELD_CENTER, HALO_CENTER, HALO_RADIUS } from './poses';
import { PALETTE } from './palette';
import { fieldFragment, fieldVertex, TRAIL } from './shaders';

const { damp } = THREE.MathUtils;

/** Adaptive grain count per device tier. */
export const FIELD_COUNT: Record<Quality, number> = { high: 16000, medium: 10000, low: 4500 };

/** New wake sample at most this often (seconds) while the pointer moves. */
const TRAIL_INTERVAL = 0.06;

function createUniforms() {
  const tilt = new THREE.Matrix3().setFromMatrix4(
    // Opened towards the raised Act III camera, so the ribbon reads as a ring, not a line.
    new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.42, 0.22, -0.1)),
  );
  return {
    uTime: { value: 0 },
    uMotion: { value: 1 },
    uBloom: { value: 0 },
    uHalo: { value: 0 },
    uDust: { value: 0 },
    uOpacity: { value: 1 },
    uPixelRatio: { value: 1 },
    uSize: { value: 8 },
    uFocus: { value: 10 },
    uCoreMatrix: { value: new THREE.Matrix4() },
    uFieldTilt: { value: tilt },
    uFieldCenter: { value: FIELD_CENTER.clone() },
    uFieldScale: { value: 1 },
    uHaloCenter: { value: HALO_CENTER.clone() },
    uHaloRadius: { value: HALO_RADIUS },
    uPlaneNormal: { value: new THREE.Vector3(0, 0, -1) },
    uPointerPos: { value: new THREE.Vector3(0, 0, 100) },
    uPointerVel: { value: new THREE.Vector3() },
    uPointerActive: { value: 0 },
    uTrail: { value: Array.from({ length: TRAIL }, () => new THREE.Vector4(0, 0, 100, -100)) },
    uTrailVel: { value: Array.from({ length: TRAIL }, () => new THREE.Vector4()) },
    uPearl: { value: new THREE.Color(PALETTE.pearl) },
    uSilver: { value: new THREE.Color(PALETTE.silver) },
    uChampagne: { value: new THREE.Color(PALETTE.champagne) },
    uGlacier: { value: new THREE.Color(PALETTE.glacier) },
  };
}

type Scratch = {
  weights: ActWeights;
  width: number;
  height: number;
  time: number;
  lastSample: number;
  slot: number;
  center: THREE.Vector3;
  normal: THREE.Vector3;
  plane: THREE.Plane;
  ndc: THREE.Vector2;
  raycaster: THREE.Raycaster;
  hit: THREE.Vector3;
  previous: THREE.Vector3;
  velocity: THREE.Vector3;
  hasPrevious: boolean;
};

const createScratch = (): Scratch => ({
  weights: createWeights(),
  width: 0,
  height: 0,
  time: 0,
  lastSample: -1,
  slot: 0,
  center: new THREE.Vector3(),
  normal: new THREE.Vector3(),
  plane: new THREE.Plane(),
  ndc: new THREE.Vector2(),
  raycaster: new THREE.Raycaster(),
  hit: new THREE.Vector3(),
  previous: new THREE.Vector3(),
  velocity: new THREE.Vector3(),
  hasPrevious: false,
});

/**
 * Act III–IV: a velvety field of mineral dust. Formations, flow and pointer parting all run
 * in the vertex shader; this frame loop only projects the pointer onto the field's plane and
 * writes uniforms (no CPU work per grain, no `needsUpdate`).
 */
export function MineralField({ quality }: { quality: Quality }) {
  const points = useRef<THREE.Points>(null);
  const scratch = useRef<Scratch | null>(null);

  const geometry = useMemo(() => {
    const data = buildFieldData(FIELD_COUNT[quality], CORE);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.core, 3));
    g.setAttribute('aRibbon', new THREE.BufferAttribute(data.ribbon, 4));
    g.setAttribute('aSeed', new THREE.BufferAttribute(data.seed, 4));
    return g;
  }, [quality]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: fieldVertex,
        fragmentShader: fieldFragment,
        uniforms: createUniforms(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        // Exact pearl / glacier / champagne tones, summed linearly.
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((state, delta) => {
    const m = points.current;
    if (!m) return;
    const s = (scratch.current ??= createScratch());
    const dt = Math.min(delta, 0.05);
    s.time += dt;
    const w = actWeights(monolith.progress, s.weights);
    // Before the fracture the grains rest unseen inside the closed stone.
    m.visible = w.split > 0.04 || w.bloom > 0.001;
    if (!m.visible) return;

    const u = (m.material as THREE.ShaderMaterial).uniforms;
    const { camera } = state;
    if (state.size.width !== s.width || state.size.height !== s.height) {
      s.width = state.size.width;
      s.height = state.size.height;
      u.uFieldScale!.value = computeLayout(s.width, s.height).fieldScale;
    }
    u.uTime!.value = s.time;
    u.uMotion!.value = monolith.reducedMotion ? 0 : 1;
    u.uBloom!.value = w.bloom;
    u.uHalo!.value = w.halo;
    u.uDust!.value = w.split * (1 - w.bloom) * 0.4;
    u.uPixelRatio!.value = state.viewport.dpr;
    (u.uCoreMatrix!.value as THREE.Matrix4).copy(stage.coreMatrix);

    // Pointer → the plane through the field, facing the camera.
    s.center.copy(FIELD_CENTER).lerp(HALO_CENTER, w.halo);
    camera.getWorldDirection(s.normal);
    s.plane.setFromNormalAndCoplanarPoint(s.normal, s.center);
    u.uFocus!.value = camera.position.distanceTo(s.center);
    (u.uPlaneNormal!.value as THREE.Vector3).copy(s.normal);

    const pointer = monolith.pointer;
    s.ndc.set(pointer.sx, pointer.sy);
    s.raycaster.setFromCamera(s.ndc, camera);
    const hit = s.raycaster.ray.intersectPlane(s.plane, s.hit) !== null;
    if (hit && s.hasPrevious && dt > 0) {
      // World-space pointer velocity, damped so the wake never jitters.
      const vx = (s.hit.x - s.previous.x) / dt;
      const vy = (s.hit.y - s.previous.y) / dt;
      const vz = (s.hit.z - s.previous.z) / dt;
      s.velocity.set(damp(s.velocity.x, vx, 6, dt), damp(s.velocity.y, vy, 6, dt), damp(s.velocity.z, vz, 6, dt));
    } else {
      s.velocity.multiplyScalar(Math.exp(-6 * dt));
    }
    s.hasPrevious = hit;
    if (hit) s.previous.copy(s.hit);

    const active = hit ? pointer.active * w.bloom * (1 - w.halo * 0.5) * (monolith.reducedMotion ? 0.6 : 1) : 0;
    (u.uPointerPos!.value as THREE.Vector3).copy(s.hit);
    (u.uPointerVel!.value as THREE.Vector3).copy(s.velocity);
    u.uPointerActive!.value = active;

    // Drop wake samples along the stroke; each springs back on its own (ring buffer).
    const speed = s.velocity.length();
    if (active > 0.05 && speed > 0.15 && s.time - s.lastSample > TRAIL_INTERVAL) {
      const slot = s.slot % TRAIL;
      (u.uTrail!.value as THREE.Vector4[])[slot]!.set(s.hit.x, s.hit.y, s.hit.z, s.time);
      (u.uTrailVel!.value as THREE.Vector4[])[slot]!.set(
        s.velocity.x,
        s.velocity.y,
        s.velocity.z,
        active * Math.min(1, speed / 1.2),
      );
      s.slot += 1;
      s.lastSample = s.time;
    }
  });

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}
