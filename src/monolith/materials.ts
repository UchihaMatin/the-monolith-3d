/*
 * Materials of The Monolith. Shared by the procedural slabs and any future `.glb` artifact,
 * so a Blender model drops into the same studio light and the same look.
 */
import * as THREE from 'three';
import type { Quality } from './quality';
import { PALETTE } from './palette';
import { coreFragment, coreVertex } from './shaders';
import { CORE } from './poses';

export type SlabMaterials = { obsidian: THREE.Material; titanium: THREE.Material };

export function createSlabMaterials(quality: Quality): SlabMaterials {
  if (quality === 'low') {
    return {
      obsidian: new THREE.MeshStandardMaterial({ color: PALETTE.basalt, roughness: 0.3, metalness: 0.2, dithering: true }),
      titanium: new THREE.MeshStandardMaterial({ color: PALETTE.titanium, roughness: 0.3, metalness: 1, dithering: true }),
    };
  }
  return {
    // Satin basalt under a clear lacquer: soft body, razor-sharp reflections of the strips.
    obsidian: new THREE.MeshPhysicalMaterial({
      color: PALETTE.basalt,
      roughness: 0.42,
      metalness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      specularIntensity: 0.6,
      dithering: true,
    }),
    // Brushed cold titanium: anisotropic streaks on capable GPUs only.
    titanium: new THREE.MeshPhysicalMaterial({
      color: PALETTE.titanium,
      roughness: 0.38,
      metalness: 1,
      anisotropy: quality === 'high' ? 0.55 : 0,
      dithering: true,
    }),
  };
}

export function createCoreMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: coreVertex,
    fragmentShader: coreFragment,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uHalf: { value: new THREE.Vector3(CORE.width / 2, CORE.height / 2, CORE.depth / 2) },
      uGlacier: { value: new THREE.Color(PALETTE.glacier) },
      uChampagne: { value: new THREE.Color(PALETTE.champagne) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    // The core runs through the plates: a slope-scaled depth bias keeps its edge-on side faces
    // from bleeding through the stone as one-pixel lines.
    polygonOffset: true,
    polygonOffsetFactor: 4,
    polygonOffsetUnits: 4,
  });
}
