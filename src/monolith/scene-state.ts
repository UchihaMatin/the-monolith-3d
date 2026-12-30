/*
 * Per-frame hand-off between scene components, outside React (written in one `useFrame`,
 * read in another). Kept apart from `runtime.ts` because it imports three.js.
 */
import * as THREE from 'three';

export const stage = {
  /** World matrix of the glass core: the mineral dust held inside it follows the artifact. */
  coreMatrix: new THREE.Matrix4(),
};
