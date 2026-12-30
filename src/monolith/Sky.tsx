import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { monolith } from './runtime';
import { smoothstep } from './timeline';
import { PALETTE } from './palette';
import { skyFragment, skyVertex } from './shaders';

/** Atmospheric depth around the artifact; in Act IV the dawn horizon rises behind the aperture. */
export function Sky() {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        uniforms: {
          uDawn: { value: 0 },
          uHorizon: { value: -0.015 },
          uVoid: { value: new THREE.Color(PALETTE.void) },
          uMist: { value: new THREE.Color(PALETTE.mist) },
          uGlacier: { value: new THREE.Color(PALETTE.glacier) },
          uChampagne: { value: new THREE.Color(PALETTE.champagne) },
        },
        side: THREE.BackSide,
        depthWrite: false,
        // Exact palette values: the void matches the CSS veil the scene fades in from.
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  useFrame((state) => {
    const m = mesh.current;
    if (!m) return;
    // Infinitely far away: the dome travels with the camera, the horizon never parallaxes.
    m.position.copy(state.camera.position);
    (m.material as THREE.ShaderMaterial).uniforms.uDawn!.value = smoothstep(0.74, 0.96, monolith.progress);
  });

  return (
    <mesh ref={mesh} material={material} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[60, 48, 24]} />
    </mesh>
  );
}
