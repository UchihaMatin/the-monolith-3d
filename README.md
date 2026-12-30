# The Monolith

An interactive, scroll-driven 3D mineral sculpture in four continuous acts, built as a lightweight standalone WebGL experience with Three.js, React Three Fiber, custom GLSL shaders, and procedural Web Audio.

Designed as a pure, text-free visual artifact with zero external 3D models, HDR files, or audio assets.

## The Four Acts

Every geometry transform, camera move, lighting level, and shader transition is a pure function of one continuous damped scroll progress value (`0 → 1`), allowing forward and reverse scrubbing like film:

1. **Act I (`0.00 → 0.25`) — The Obsidian Monolith**  
   Five precision-beveled satin basalt and brushed titanium slabs stand joined in atmospheric mist. Moving the pointer rotates the procedural studio environment rig so vitrine light strips glide across the analytic edge fillets.
2. **Act II (`0.25 → 0.52`) — Precision Fracture**  
   The slabs levitate apart along horizontal planes, revealing a smoked glacier-glass core rendered with chromatic Fresnel edges, an inner vertical light filament, and slow drifting caustics. Pointer proximity drives under-damped spring magnetic repulsion on nearby plates.
3. **Act III (`0.52 → 0.78`) — The Living Mineral Field**  
   The stone slabs retreat to the periphery as up to 16,000 mineral grains bloom out of the glass core into a flowing Möbius ribbon. Moving the pointer (or dragging on touch devices) parts the field in real time with radial displacement, tangential drag, divergence-free analytic curl wakes, and a 6-sample spring-back trail ring buffer — all computed on the GPU in the vertex shader.
4. **Act IV (`0.78 → 1.00`) — The Horizon Aperture**  
   The field settles into a tranquil orbital halo while the five slabs reassemble into a monumental archway framing a procedural champagne-and-glacier dawn horizon.

## Technical Highlights

- **Procedural Precision Geometry:** Slabs are generated via `ExtrudeGeometry` with circular edge fillets and analytic per-vertex normals so flat faces remain optically flat while curved bevels catch single razor-sharp specular lines.
- **Procedural Studio Lighting:** Museum vitrine light strips rendered once (`frames={1}`) into an internal environment map via `@react-three/drei` `<Environment>` + `<Lightformer>` — zero network HDR downloads.
- **Custom GLSL Shaders:** Dedicated vertex/fragment shaders for the smoked glacier-glass core, GPU-driven 3-formation mineral particle field with curl-wake parting, and dithered atmospheric dawn sky dome.
- **Procedural Web Audio (`src/monolith/audio.ts`):** Muted by default and created only on user gesture — a beating sub-drone under a breathing low-pass filter, an Act IV harmonic fifth, and high crystalline partials routed through a synthesized convolution reverb hall driven by field-parting velocity.
- **Performance & Resilience:**
  - Adaptive device tiering (`high` / `medium` / `low`) scaling particle count (`16k` / `10k` / `4.5k`), environment map resolution, bevel segments, and materials (`MeshPhysicalMaterial` with clearcoat & anisotropy vs. `MeshStandardMaterial`).
  - Capped pixel ratio (`1.5` max on desktop, `1` on mobile/touch).
  - Zero per-frame heap allocations inside `useFrame` and zero React re-renders during scroll/pointer scrubbing.
  - Automatic pause when the browser tab is hidden (`visibilitychange`), `prefers-reduced-motion` support, `webglcontextlost` recovery with graceful atmospheric fallback, and full GPU/audio resource disposal on unmount.

## Controls

- **Scroll / Touch vertical swipe:** Scrub continuously through all four acts.
- **Mouse move / Touch drag:** Rotate studio reflections (Act I), magnetically repel levitating plates (Act II), and part the mineral field (Act III).
- **Top-left 4-segment rail:** View progress or click any segment to glide directly to an act.
- **Keyboard:** `ArrowDown` / `ArrowUp`, `PageDown` / `PageUp`, `Space`, `Home`, `End`.
- **Top-right sound icon:** Toggle the procedural ambient soundscape.

## Tech Stack

- **Vite 6** + **React 19** + **TypeScript 5.9**
- **Tailwind CSS 4** (`@tailwindcss/vite`)
- **Three.js 0.186** + **@react-three/fiber 9** + **@react-three/drei 10**

## Local Development

```bash
npm install
npm run dev
```

### Typecheck & Production Build

```bash
npx tsc --noEmit
npm run build
npm run preview
```
