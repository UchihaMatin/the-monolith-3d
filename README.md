<div align="center">

<a href="https://the-monolith-3d.vercel.app">
  <img src="docs/media/banner.svg" alt="THE MONOLITH — Interactive 3D Mineral Sculpture" width="100%" />
</a>

<br />
<br />

<p>
  <strong>A pure, full-bleed, text-free WebGL sculpture in four continuous acts.</strong><br />
  Zero external 3D models, HDR maps, textures, or audio files — every bevel, vitrine reflection, caustic, particle wake, and ambient harmonic is computed procedurally in real time.
</p>

<p>
  <a href="https://the-monolith-3d.vercel.app"><img src="https://img.shields.io/badge/LIVE_DEMO-the--monolith--3d.vercel.app-e5c48b?style=flat-square&logo=vercel&logoColor=06080d" alt="Live Demo" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19.3-111622?style=flat-square&logo=react&logoColor=d6ecf8" alt="React 19.3" /></a>
  <a href="https://threejs.org/"><img src="https://img.shields.io/badge/Three.js-0.186-111622?style=flat-square&logo=threedotjs&logoColor=eef1f4" alt="Three.js 0.186" /></a>
  <a href="https://r3f.docs.pmnd.rs/"><img src="https://img.shields.io/badge/R3F-9.8-111622?style=flat-square&labelColor=0d1320&color=9aa7b8" alt="React Three Fiber 9.8" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.9-111622?style=flat-square&logo=typescript&logoColor=d6ecf8" alt="TypeScript 5.9" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-6.3-111622?style=flat-square&logo=vite&logoColor=e5c48b" alt="Vite 6.3" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-111622?style=flat-square&labelColor=0d1320&color=e5c48b" alt="MIT License" /></a>
</p>

<p>
  <a href="https://the-monolith-3d.vercel.app"><strong>Live Demo</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#the-four-acts">The Four Acts</a>
  &nbsp;&middot;&nbsp;
  <a href="#interactive-controls">Interactive Controls</a>
  &nbsp;&middot;&nbsp;
  <a href="#engineering--look-dev">Technical Craft</a>
  &nbsp;&middot;&nbsp;
  <a href="#quick-start">Quick Start</a>
</p>

<br />

<a href="https://the-monolith-3d.vercel.app">
  <img src="docs/media/hero-showcase.gif" alt="THE MONOLITH — Continuous four-act WebGL showcase" width="100%" />
</a>

</div>

<br />

---

## The Four Acts

Every slab transform, camera pose, studio reflection level, and shader transition is a pure function of one continuous damped scroll value (`0 → 1`), allowing seamless forward and reverse scrubbing like film.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/media/act1-monolith.png" alt="Act I — The Obsidian Monolith" width="100%" />
      <p>
        <strong>01 &mdash; The Obsidian Monolith</strong> <code>0.00 &rarr; 0.25</code><br />
        Five precision-filleted satin basalt and brushed titanium slabs stand joined in cool slate mist. Pointer motion turns the studio environment rig so vitrine light strips glide across analytic edge bevels.
      </p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/media/act2-fracture.gif" alt="Act II — Precision Fracture" width="100%" />
      <p>
        <strong>02 &mdash; Precision Fracture</strong> <code>0.25 &rarr; 0.52</code><br />
        The plates levitate apart along horizontal planes to reveal a smoked glacier-glass core with chromatic Fresnel rims and drifting caustics. Nearby plates react to pointer proximity via under-damped magnetic springs.
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/media/act3-particles.gif" alt="Act III — The Living Mineral Field" width="100%" />
      <p>
        <strong>03 &mdash; The Living Mineral Field</strong> <code>0.52 &rarr; 0.78</code><br />
        Up to 16,000 mineral grains bloom from the core into a flowing M&ouml;bius ribbon while the stone slabs retreat. Moving the cursor or dragging on touch parts the field on the GPU with curl wakes and a spring-back trail.
      </p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/media/act4-horizon.png" alt="Act IV — The Horizon Aperture" width="100%" />
      <p>
        <strong>04 &mdash; The Horizon Aperture</strong> <code>0.78 &rarr; 1.00</code><br />
        The mineral field settles into a tranquil orbital halo as the five slabs reassemble into a monumental archway framing a procedural champagne-and-glacier dawn horizon.
      </p>
    </td>
  </tr>
</table>

<br />

## Interactive Controls

| Input | Behavior |
| :--- | :--- |
| **Scroll Wheel** / **Trackpad** | Scrub smoothly forward or backward through all four acts |
| **Touch Vertical Swipe** | Scrub the timeline with natural flick inertia |
| **Pointer Move** / **Touch Drag** | Glide studio reflections (Act I), repel levitating plates (Act II), and part the mineral field (Act III) |
| **Top-Left 4-Segment Rail** | Inspect live progress or click any segment to glide directly to an act |
| <kbd>&darr;</kbd> <kbd>&uarr;</kbd> &nbsp;<kbd>PageDown</kbd> <kbd>PageUp</kbd> &nbsp;<kbd>Space</kbd> | Step cleanly forward or backward between composed act poses |
| <kbd>Home</kbd> / <kbd>End</kbd> | Jump immediately to Act I or Act IV |
| **Top-Right Speaker Icon** | Toggle the procedural Web Audio ambient soundscape |

<br />

## Engineering & Look-Dev

- **Custom GLSL Shaders (`src/monolith/shaders.ts`)** &mdash; Additive glacier-glass core (per-channel chromatic Fresnel, vertical filament, volumetric caustics), GPU-driven 3-formation mineral field with divergence-free analytic curl wakes and a 6-sample ring-buffer trail, plus a screen-space dithered dawn sky dome.
- **Analytic Precision Geometry & Studio Lighting (`geometry.ts`, `Studio.tsx`)** &mdash; Extruded rounded slabs with analytically computed vertex normals catch razor-sharp specular highlights from nine procedural `@react-three/drei` `<Lightformer>` strips baked once into `<Environment frames={1}>` and rotated via `scene.environmentRotation`.
- **Damped Physics Outside React (`runtime.ts`, `CameraRig.tsx`, `ProceduralMonolith.tsx`)** &mdash; Frame-rate-independent damping (`THREE.MathUtils.damp`) and semi-implicit under-damped plate springs run inside `useFrame` and a single DOM `rAF` director with **zero React re-renders** while scrubbing.
- **Procedural Web Audio (`audio.ts`)** &mdash; Muted by default and created only on user gesture: beating sub-drone oscillators under an LFO-swept low-pass filter, an Act IV harmonic fifth, and stereo-panned crystalline partials routed through a synthesized convolution reverb impulse modulated by field-parting speed.
- **Adaptive Quality & Resilience (`quality.ts`, `MonolithCanvas.tsx`)** &mdash; Hardware-tiered quality (`high` / `medium` / `low`), capped DPR, tab-visibility pause (`visibilitychange`), `prefers-reduced-motion` support, automatic `webglcontextlost` recovery with CSS horizon fallback, and strict GPU/audio `.dispose()` on unmount.

<br />

<details>
<summary><strong>Architecture &mdash; Module Graph &amp; Directory Map</strong></summary>

<br />

```mermaid
flowchart LR
  Stage["MonolithStage.tsx<br/>Input &bull; rAF Director &bull; HUD"] -->|mutable runtime| Canvas["MonolithCanvas.tsx<br/>R3F Canvas &bull; DPR &bull; Fog"]
  Stage -->|weights &amp; speed| Audio["audio.ts<br/>Procedural Web Audio"]
  Canvas --> Camera["CameraRig.tsx"]
  Canvas --> Studio["Studio.tsx<br/>Lightformer Env"]
  Canvas --> Sky["Sky.tsx<br/>Dawn Dome"]
  Canvas --> Mono["ProceduralMonolith.tsx<br/>5 Slabs &bull; Glass Core"]
  Mono -->|coreMatrix| Field["MineralField.tsx<br/>16k GPU Grains"]
```

| File | Responsibility |
| :--- | :--- |
| `src/monolith/MonolithStage.tsx` | Full-screen `100dvh` stage, wheel/touch/keyboard listeners, zero-rerender `rAF` director, text-free 4-segment rail & sound toggle |
| `src/monolith/MonolithCanvas.tsx` | R3F `<Canvas>`, capped DPR, `PauseWhenHidden`, fog breathing director, and `webglcontextlost` recovery |
| `src/monolith/CameraRig.tsx` | Subject-framing architectural camera with damped pointer parallax and atmospheric entry approach |
| `src/monolith/Studio.tsx` | Procedural vitrine `<Environment>` with nine `<Lightformer>` strips and dynamic environment rotation |
| `src/monolith/Sky.tsx` | Camera-locked sky sphere transitioning from deep slate mist to the Act IV champagne-glacier horizon |
| `src/monolith/ProceduralMonolith.tsx` | Five precision basalt/titanium slabs, additive glacier-glass core, and Act II magnetic spring repulsion |
| `src/monolith/MineralField.tsx` | GPU-driven particle field morphing across core inclusions, M&ouml;bius ribbon, and orbital halo with pointer parting |
| `src/monolith/shaders.ts` | Custom GLSL vertex & fragment shaders for the glass core, mineral field, and dawn sky |
| `src/monolith/geometry.ts` | `ExtrudeGeometry` filleted slab builder with analytic normals + deterministic `mulberry32` field generator |
| `src/monolith/materials.ts` | Clearcoated satin basalt, anisotropic brushed titanium, and additive core `ShaderMaterial` |
| `src/monolith/poses.ts` | Four-act slab & camera pose choreography and responsive viewport framing math |
| `src/monolith/timeline.ts` | Continuous `0 → 1` progress arc, overlapping `smoothstep` weights, act anchors, and segment fills |
| `src/monolith/runtime.ts` | Mutable runtime & pointer signal shared between DOM input and R3F without triggering React renders |
| `src/monolith/scene-state.ts` | Per-frame `coreMatrix` hand-off between `ProceduralMonolith` and `MineralField` |
| `src/monolith/palette.ts` | Raw mineral hex palette mirrored from `src/index.css` custom properties |
| `src/monolith/quality.ts` | Device capability tiering, mobile detection, DPR capping, and WebGL support probe |
| `src/monolith/audio.ts` | Synthesized sub-drone, LFO filter, reverb impulse, and velocity-reactive crystalline shimmer |

</details>

<details>
<summary><strong>Performance &amp; GPU Disposal Strategy</strong></summary>

<br />

| Tier | Detection | Particles | Env Resolution | Slab Bevels | Materials | Max DPR |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| **High** | Desktop, `&gt; 4` cores, `&gt; 4 GB` RAM | `16,000` | `256` | `5` segments | `MeshPhysicalMaterial` (clearcoat + anisotropy) | `1.5` |
| **Medium** | Mid-tier desktop / high-core mobile | `10,000` | `128` | `5` segments | `MeshPhysicalMaterial` (clearcoat) | `1.25` (desktop) / `1` (mobile) |
| **Low** | `&le; 2` cores, `&le; 2 GB` RAM, or low-core touch | `4,500` | `128` | `3` segments | `MeshStandardMaterial` | `1` |

- **Zero per-frame allocations:** All vectors, matrices, quaternions, raycasters, and spring arrays are pre-allocated in persistent scratch refs outside the render loop.
- **Hidden-tab throttling:** `PauseWhenHidden` switches R3F's frameloop to `'never'` on `visibilitychange` when `document.hidden` is true.
- **Reduced motion:** Honors `(prefers-reduced-motion: reduce)` by disabling continuous drift/tilt, tightening damping, and shortening CSS transitions.
- **Strict cleanup:** Every custom `BufferGeometry`, `Material`, `ShaderMaterial`, event listener, timer, and Web Audio node is explicitly stopped and `.dispose()`d on unmount.

</details>

<br />

## Quick Start

```bash
# Clone the repository
git clone https://github.com/UchihaMatin/the-monolith-3d.git
cd the-monolith-3d

# Install dependencies
npm install

# Run locally
npm run dev
```

```bash
# Type-check & build for production
npx tsc --noEmit
npm run build

# Preview production bundle
npm run preview
```

<br />

---

<div align="center">
  <sub>Released under the <a href="./LICENSE">MIT License</a> &copy; 2026 UchihaMatin</sub>
</div>
