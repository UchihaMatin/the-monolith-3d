import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { resolveCanvasDpr, type Quality } from './quality';
import { monolith } from './runtime';
import { PALETTE } from './palette';
import { CameraRig } from './CameraRig';
import { Studio } from './Studio';
import { Sky } from './Sky';
import { ProceduralMonolith } from './ProceduralMonolith';
import { MineralField } from './MineralField';

/** Stops rendering while the tab is hidden. */
function PauseWhenHidden() {
  const setFrameloop = useThree((s) => s.setFrameloop);
  useEffect(() => {
    const onChange = () => setFrameloop(document.hidden ? 'never' : 'always');
    onChange();
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [setFrameloop]);
  return null;
}

/** Counts rendered frames (the DOM director waits for them) and breathes the fog. */
function SceneDirector() {
  useFrame((state, delta) => {
    monolith.frames += 1;
    const fog = state.scene.fog;
    if (!(fog instanceof THREE.FogExp2)) return;
    const { phase, reducedMotion } = monolith;
    // Act I opens in deep cool-slate fog and clears smoothly as the sculpture arrives.
    const target = phase === 'boot' ? 0.24 : 0.028;
    const lambda = reducedMotion ? 40 : 0.9;
    fog.density = THREE.MathUtils.damp(fog.density, target, lambda, Math.min(delta, 0.05));
  });
  return null;
}

export type MonolithCanvasProps = {
  quality: Quality;
  /** The WebGL context was lost (driver reset, GPU pressure). */
  onContextLost: () => void;
};

export function MonolithCanvas({ quality, onContextLost }: MonolithCanvasProps) {
  const [dpr] = useState(() => resolveCanvasDpr(quality));
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const lostCallback = useRef(onContextLost);
  useEffect(() => {
    lostCallback.current = onContextLost;
  });

  const onLost = useCallback((event: Event) => {
    // Keeps the context restorable; the parent remounts the canvas.
    event.preventDefault();
    lostCallback.current();
  }, []);

  useEffect(
    () => () => {
      canvas.current?.removeEventListener('webglcontextlost', onLost);
    },
    [onLost],
  );

  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: 30, near: 0.1, far: 140, position: [0, 0, 18] }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => {
        canvas.current = gl.domElement;
        gl.domElement.addEventListener('webglcontextlost', onLost);
      }}
      aria-hidden
    >
      <color attach="background" args={[PALETTE.void]} />
      <fogExp2 attach="fog" args={[PALETTE.mist, 0.24]} />
      <PauseWhenHidden />
      <SceneDirector />
      <CameraRig />
      <Studio resolution={quality === 'high' ? 256 : 128} />
      <Sky />
      <ProceduralMonolith quality={quality} />
      <MineralField quality={quality} />
    </Canvas>
  );
}
