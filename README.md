# THE MONOLITH

An interactive, scroll-driven 3D mineral sculpture in four continuous acts — built with Three.js, React Three Fiber, custom GLSL shaders, and procedural Web Audio.

[![Live Demo](https://img.shields.io/badge/Live_Demo-the--monolith--3d.vercel.app-e5c48b?style=flat-square&logo=vercel&logoColor=06080d)](https://the-monolith-3d.vercel.app)
[![React 19.3](https://img.shields.io/badge/React-19.3-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Three.js 0.186](https://img.shields.io/badge/Three.js-0.186-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![React Three Fiber 9](https://img.shields.io/badge/R3F-9.8-111622?style=flat-square)](https://r3f.docs.pmnd.rs/)
[![Drei 10](https://img.shields.io/badge/Drei-10.7-111622?style=flat-square)](https://drei.docs.pmnd.rs/)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite 6](https://img.shields.io/badge/Vite-6.3-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-e5c48b?style=flat-square)](./LICENSE)

**Live Demo:** https://the-monolith-3d.vercel.app

Designed as a pure, full-bleed (`100dvh`), text-free WebGL artifact with **zero external 3D models, HDR maps, textures, or audio files** — every bevel, reflection strip, caustic, particle wake, and ambient harmonic is generated procedurally in real time.

---

## The Four Acts

Every geometry transform, camera frame, studio lighting intensity, and shader transition is a pure function of one continuous damped scroll progress value (`0 → 1`), allowing seamless forward and reverse scrubbing like film:

| Act | Range | Title | Experience |
| --- | --- | --- | --- |
| **I** | `0.00 → 0.25` | **The Obsidian Monolith** | Five precision-filleted satin basalt and brushed titanium slabs stand joined in deep slate mist. Pointer movement rotates the procedural studio rig so vitrine light strips glide across analytic edge bevels. |
| **II** | `0.25 → 0.52` | **Precision Fracture** | The slabs levitate apart along horizontal planes to reveal a smoked glacier-glass core with chromatic Fresnel rims, a vertical light filament, and slow drifting caustics. Pointer proximity drives under-damped spring magnetic repulsion on nearby plates. |
| **III** | `0.52 → 0.78` | **The Living Mineral Field** | The stone slabs retreat to the periphery as up to 16,000 mineral grains bloom out of the core into a flowing Möbius ribbon. Moving the cursor or dragging on touch parts the field on the GPU with radial displacement, tangential drag, curl wakes, and a 6-sample spring-back trail. |
| **IV** | `0.78 → 1.00` | **The Horizon Aperture** | The grains gather into a tranquil orbital halo while the five slabs reassemble into a monumental archway framing a procedural champagne-and-glacier dawn horizon. |

---

## Technical Highlights

- **Custom GLSL Shaders (`src/monolith/shaders.ts`):**
  - *Glacier-Glass Core:* Additive shader combining per-channel chromatic Fresnel dispersion, an internal vertical light filament, animated volumetric caustics, and specular vitrine reflection bands.
  - *Mineral Particle Field:* Vertex-shader morphing across three formations (core inclusions → Möbius ribbon → orbital halo), camera-plane pointer parting, divergence-free trigonometric curl wakes, depth-of-field bokeh discs, and a 6-sample ring-buffer trail with damped overshoot recovery.
  - *Atmospheric Dawn Sky Dome:* Camera-locked sky sphere blending cool slate mist into a champagne-to-glacier Act IV horizon line with screen-space dithering to eliminate near-black banding.
- **Procedural Museum Vitrine Studio (`src/monolith/Studio.tsx`):**
  - Built entirely with `@react-three/drei` `<Environment frames={1}>` and nine positioned `<Lightformer>` strips (overhead vitrine, unequal side keys, floor bounce, and a champagne rim accent) — rotated dynamically via `scene.environmentRotation` without re-rendering the cube map.
- **Analytic Precision Geometry & PBR Materials (`geometry.ts`, `materials.ts`):**
  - Extruded rounded slabs with analytically computed per-vertex normals so flat faces remain optically flat while circular bevels catch razor-sharp specular highlights.
  - Satin clearcoated basalt (`MeshPhysicalMaterial`) paired with anisotropic brushed titanium on high-tier GPUs, stepping down gracefully to `MeshStandardMaterial` on low-tier devices.
- **Damped Scroll, Camera & Spring Physics (`CameraRig.tsx`, `ProceduralMonolith.tsx`):**
  - Frame-rate-independent damping (`MathUtils.damp`) drives scroll scrubbing, touch flick inertia, camera parallax, and Act II semi-implicit under-damped magnetic plate springs with zero React re-renders during interaction.
- **Procedural Web Audio (`src/monolith/audio.ts`):**
  - Muted by default and instantiated on the first user toggle: two beating sub-drone sines under an LFO-modulated low-pass filter, an Act IV harmonic fifth, and stereo-panned high crystalline partials routed through a synthesized convolution reverb impulse modulated by particle-parting velocity.
- **Performance & Resilience (`quality.ts`, `MonolithCanvas.tsx`, `MonolithStage.tsx`):**
  - Adaptive device tiering (`high` / `medium` / `low`) scaling particle count (`16,000` / `10,000` / `4,500`), environment resolution (`256` / `128`), bevel segments (`5` / `3`), and capped DPR (`[1, 1.5]` desktop, `1` on mobile/touch).
  - Pre-allocated scratch buffers ensure **zero per-frame heap allocations** inside `useFrame`.
  - Automatic frame-loop pause on `visibilitychange`, `prefers-reduced-motion` support, `webglcontextlost` recovery (with CSS atmospheric fallback), and complete `.dispose()` of all geometries, materials, and audio nodes on unmount.

---

## Controls

| Input | Action |
| --- | --- |
| **Mouse wheel / Trackpad** | Scrub continuously forward or backward through all four acts |
| **Touch vertical swipe** | Scrub through the timeline with flick inertia |
| **Mouse move / Touch drag** | Rotate studio light reflections (Act I), repel levitating plates (Act II), and part the mineral field (Act III) |
| **Top-left 4-segment rail** | View act progress or click any segment to glide directly to that act |
| **`↓` / `↑` · `PageDown` / `PageUp` · `Space`** | Step forward or backward between composed act poses |
| **`Home` / `End`** | Jump to Act I or Act IV |
| **Top-right speaker icon** | Toggle the procedural Web Audio soundscape |

---

## Architecture (`src/monolith/`)

```text
src/monolith/
├── MonolithStage.tsx        Full-screen 100dvh shell, input listeners, rAF director, text-free HUD
├── MonolithCanvas.tsx       R3F <Canvas>, capped DPR, tab-visibility pause, fog director, context-loss guard
├── CameraRig.tsx            Architectural subject-framing camera with damped pointer parallax & entry approach
├── Studio.tsx               Procedural <Environment> + <Lightformer> vitrine lighting rig
├── Sky.tsx                  Atmospheric depth mist & Act IV dawn horizon dome
├── ProceduralMonolith.tsx   5 precision slabs, glacier-glass core & Act II magnetic spring repulsion
├── MineralField.tsx         GPU-driven 3-formation particle system & pointer curl-wake parting
├── shaders.ts               Custom GLSL vertex/fragment shaders (core, mineral field, sky dome)
├── geometry.ts              Analytic-normal rounded slab builder & deterministic mulberry32 field generator
├── materials.ts             PBR basalt/titanium materials & additive glacier-glass core shader material
├── poses.ts                 4-act slab & camera choreography + responsive framing math
├── timeline.ts              Continuous 0 → 1 progress arc, overlapping smoothstep weights & segment fills
├── runtime.ts               Zero-rerender mutable runtime & pointer signal outside React
├── scene-state.ts           Per-frame coreMatrix hand-off between monolith and mineral field
├── palette.ts               Mineral color tokens mirrored from src/index.css
├── quality.ts               Device tiering, mobile detection, DPR cap & WebGL probe
└── audio.ts                 Procedural Web Audio sub-drone, synthesized reverb & crystalline shimmer
```

---

## Quick Start

```bash
# Install dependencies
npm install

# Start local development server
npm run dev

# Type-check & create production build
npx tsc --noEmit
npm run build

# Preview production bundle locally
npm run preview
```

---

## License

Released under the [MIT License](./LICENSE) © 2026 UchihaMatin.
