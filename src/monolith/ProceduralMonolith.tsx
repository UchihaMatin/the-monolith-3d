import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Quality } from './quality';
import { monolith } from './runtime';
import { stage } from './scene-state';
import { actWeights, createWeights, type ActWeights } from './timeline';
import { createSlabGeometry } from './geometry';
import { createCoreMaterial, createSlabMaterials } from './materials';
import {
  composeSlab,
  computeLayout,
  CORE,
  createSlabPoseTable,
  SLAB_DEPTH,
  SLAB_RADIUS,
  SLAB_WIDTH,
  SLABS,
  type StageLayout,
} from './poses';

const { damp } = THREE.MathUtils;

/** Spring state per slab: [offsetX, velX, offsetZ, velZ, rotX, velRotX, rotZ, velRotZ]. */
const SPRING_STRIDE = 8;

/** Semi-implicit, slightly under-damped spring: suspended steel plates settle with a sway. */
function spring(state: Float32Array, i: number, target: number, stiffness: number, dt: number) {
  const damping = 2 * Math.sqrt(stiffness) * 0.55;
  const accel = -stiffness * (state[i]! - target) - damping * state[i + 1]!;
  state[i + 1] = state[i + 1]! + accel * dt;
  state[i] = state[i]! + state[i + 1]! * dt;
}

type Scratch = {
  weights: ActWeights;
  layout: StageLayout;
  width: number;
  height: number;
  time: number;
  tiltX: number;
  tiltY: number;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  spread: THREE.Vector3;
  micro: THREE.Euler;
  microQ: THREE.Quaternion;
  ndc: THREE.Vector2;
  raycaster: THREE.Raycaster;
  plane: THREE.Plane;
  hit: THREE.Vector3;
  springs: Float32Array;
};

const createScratch = (): Scratch => ({
  weights: createWeights(),
  layout: computeLayout(1, 1),
  width: 0,
  height: 0,
  time: 0,
  tiltX: 0,
  tiltY: 0,
  position: new THREE.Vector3(),
  quaternion: new THREE.Quaternion(),
  spread: new THREE.Vector3(),
  micro: new THREE.Euler(),
  microQ: new THREE.Quaternion(),
  ndc: new THREE.Vector2(),
  raycaster: new THREE.Raycaster(),
  plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
  hit: new THREE.Vector3(),
  springs: new Float32Array(SLABS.length * SPRING_STRIDE),
});

/**
 * The artifact: five precision slabs around a glacier-glass core, procedurally built.
 * A Blender `.glb` can replace this component: map its five meshes to `composeSlab()` and
 * publish the core's world matrix to `stage.coreMatrix`; the studio light stays the same.
 */
export function ProceduralMonolith({ quality }: { quality: Quality }) {
  const group = useRef<THREE.Group>(null);
  const slabs = useRef<(THREE.Mesh | null)[]>([]);
  const core = useRef<THREE.Mesh>(null);
  const scratch = useRef<Scratch | null>(null);

  const segments = quality === 'low' ? 3 : 5;
  const geometries = useMemo(
    () =>
      SLABS.map((slab) =>
        createSlabGeometry({ width: SLAB_WIDTH, height: slab.height, depth: SLAB_DEPTH, radius: SLAB_RADIUS, segments }),
      ),
    [segments],
  );
  const coreGeometry = useMemo(() => createSlabGeometry({ ...CORE, segments: 4 }), []);
  const materials = useMemo(() => createSlabMaterials(quality), [quality]);
  const coreMaterial = useMemo(() => createCoreMaterial(), []);
  const table = useMemo(() => createSlabPoseTable(), []);

  // Passed as props, so fiber does not own them: dispose on unmount (zero GPU leak).
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);
  useEffect(() => () => coreGeometry.dispose(), [coreGeometry]);
  useEffect(
    () => () => {
      materials.obsidian.dispose();
      materials.titanium.dispose();
    },
    [materials],
  );
  useEffect(() => () => coreMaterial.dispose(), [coreMaterial]);

  useFrame((state, delta) => {
    const s = (scratch.current ??= createScratch());
    const dt = Math.min(delta, 1 / 30);
    const motion = monolith.reducedMotion ? 0 : 1;
    s.time += dt * motion;
    if (state.size.width !== s.width || state.size.height !== s.height) {
      s.width = state.size.width;
      s.height = state.size.height;
      s.layout = computeLayout(s.width, s.height);
    }
    const w = actWeights(monolith.progress, s.weights);
    const pointer = monolith.pointer;

    // Heavy, dignified tilt (±6° in Act I) and a slow weightless float.
    const g = group.current;
    if (g) {
      const tilt = (0.105 * (1 - w.split) + 0.05 * w.split * (1 - w.bloom) + 0.02 * w.bloom) * (1 - w.halo * 0.7) * motion;
      s.tiltY = damp(s.tiltY, pointer.sx * tilt, 1.5, dt);
      s.tiltX = damp(s.tiltX, -pointer.sy * tilt * 0.6, 1.5, dt);
      g.rotation.set(s.tiltX, s.tiltY, 0);
      g.position.y = Math.sin(s.time * 0.42) * 0.05 * (1 - w.halo);
    }

    // Act II magnetism: the pointer's height on the artifact plane repels nearby plates.
    s.ndc.set(pointer.sx, pointer.sy);
    s.raycaster.setFromCamera(s.ndc, state.camera);
    const aimed = s.raycaster.ray.intersectPlane(s.plane, s.hit) !== null;
    const magnet = aimed ? w.split * (1 - w.bloom) * pointer.active * motion : 0;

    for (let i = 0; i < SLABS.length; i++) {
      const mesh = slabs.current[i];
      if (!mesh) continue;
      const scale = composeSlab(table, i, w, s.layout, s.position, s.quaternion, s.spread);
      const dy = s.position.y - s.hit.y;
      const proximity = Math.exp(-(dy * dy) / 0.36) * magnet;
      const away = Math.sign(s.position.x - s.hit.x) || 1;
      const stiffness = 34 + i * 7;
      const o = i * SPRING_STRIDE;
      // Depth and pitch stay small: the plates must never slide off the glass core they hold.
      spring(s.springs, o, away * proximity * 0.16, stiffness, dt);
      spring(s.springs, o + 2, -proximity * 0.04, stiffness, dt);
      spring(s.springs, o + 4, (Math.sign(dy) || 1) * proximity * 0.04, stiffness, dt);
      spring(s.springs, o + 6, away * proximity * 0.08, stiffness, dt);

      s.position.x += s.springs[o]!;
      s.position.z += s.springs[o + 2]!;
      // Levitating plates sway, each on its own phase.
      s.position.y += Math.sin(s.time * 0.6 + i * 1.3) * 0.022 * w.split * (1 - w.bloom);
      s.micro.set(s.springs[o + 4]!, 0, s.springs[o + 6]!);
      s.quaternion.multiply(s.microQ.setFromEuler(s.micro));

      mesh.position.copy(s.position);
      mesh.quaternion.copy(s.quaternion);
      mesh.scale.setScalar(scale);
    }

    // The glass core glows through the gaps (II), then opens into the field (III).
    const c = core.current;
    if (c) {
      const opacity = w.split * (1 - w.bloom) * (1 - w.bloom);
      c.visible = opacity > 0.002;
      c.rotation.set(0, 0.32, 0);
      c.position.y = Math.sin(s.time * 0.6 + 2.6) * 0.022 * w.split;
      c.scale.setScalar(1 + w.bloom * 0.35);
      const u = (c.material as THREE.ShaderMaterial).uniforms;
      u.uOpacity!.value = opacity;
      u.uTime!.value = s.time;
      stage.coreMatrix.copy(c.matrixWorld);
    }
  });

  return (
    <group ref={group}>
      {SLABS.map((slab, i) => (
        <mesh
          key={i}
          ref={(mesh) => {
            slabs.current[i] = mesh;
          }}
          geometry={geometries[i]}
          material={slab.kind === 'titanium' ? materials.titanium : materials.obsidian}
        />
      ))}
      <mesh ref={core} geometry={coreGeometry} material={coreMaterial} renderOrder={2} visible={false} />
    </group>
  );
}
