import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { monolith } from './runtime';
import { actWeights, createWeights } from './timeline';
import { PALETTE } from './palette';

const { damp, lerp } = THREE.MathUtils;

/**
 * Museum vitrine lighting: elongated light strips rendered once into the environment map
 * (no network, no HDR file). The pointer turns the whole rig through
 * `scene.environmentRotation`, so reflections glide across the bevels without re-rendering
 * the cube; `scene.environmentIntensity` sets the level per act.
 */
export function Studio({ resolution }: { resolution: number }) {
  const key = useRef<THREE.DirectionalLight>(null);
  const rig = useRef({ weights: createWeights(), yaw: 0, pitch: 0 });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = rig.current;
    const w = actWeights(monolith.progress, s.weights);
    const motion = monolith.reducedMotion ? 0 : 1;
    const { sx, sy } = monolith.pointer;
    // Strongest in Act I, calmer once the field and the aperture take over.
    const reach = (1 - w.split * 0.45) * (1 - w.halo * 0.6) * motion;
    s.yaw = damp(s.yaw, sx * 0.55 * reach + w.split * 0.35 - w.bloom * 0.5 + w.halo * 0.15, 1.6, dt);
    s.pitch = damp(s.pitch, -sy * 0.22 * reach, 1.6, dt);
    state.scene.environmentRotation.set(s.pitch, s.yaw, 0);
    state.scene.environmentIntensity = lerp(lerp(lerp(1.35, 1.3, w.split), 0.55, w.bloom), 0.9, w.halo);
    if (key.current) key.current.intensity = 0.55 + w.split * 0.25 - w.bloom * 0.3;
  });

  return (
    <>
      <directionalLight ref={key} position={[-4, 6, 5]} intensity={0.55} color={PALETTE.glacier} />
      <Environment resolution={resolution} frames={1}>
        <color attach="background" args={['#05070b']} />
        {/* Overhead vitrine strip: one long highlight along every top fillet. */}
        <Lightformer form="rect" intensity={4} color="#eef4fa" position={[0, 6, 0.5]} scale={[12, 2.4, 1]} />
        {/* Tall side strips, deliberately unequal for depth: the vertical edge lines. */}
        <Lightformer form="rect" intensity={3} color={PALETTE.glacier} position={[-6, 0.5, 2]} scale={[2.2, 10, 1]} />
        <Lightformer form="rect" intensity={1.6} color={PALETTE.glacier} position={[6, 0.5, -1]} scale={[1.4, 10, 1]} />
        {/* A dim softbox behind the viewer: just enough sheen for titanium to read as metal. */}
        <Lightformer form="rect" intensity={0.2} color="#dfe7ef" position={[2.5, 2, 8]} scale={[9, 4, 1]} />
        {/* A front strip: one soft line travels across the faces as the rig turns. */}
        <Lightformer form="rect" intensity={1.4} color="#eef4fa" position={[-3, 1, 7]} scale={[0.6, 8, 1]} />
        {/* Cool floor bounce. */}
        <Lightformer form="rect" intensity={0.25} color={PALETTE.titanium} position={[0, -6, 2]} scale={[10, 3, 1]} />
        {/* Large dim panels behind: grazing edges catch them, so the silhouette separates.
            The lower one is warm, so undersides hold a trace of dawn. */}
        <Lightformer form="rect" intensity={0.7} color={PALETTE.glacier} position={[0, 2.8, -9]} scale={[10, 4.6, 1]} />
        <Lightformer form="rect" intensity={0.4} color={PALETTE.champagne} position={[0, -1.7, -9]} scale={[10, 4.4, 1]} />
        {/* The single warm accent: a champagne rim behind the artifact. */}
        <Lightformer form="rect" intensity={1.8} color={PALETTE.champagne} position={[0, 1.8, -7]} scale={[8, 0.4, 1]} />
      </Environment>
    </>
  );
}
