import { Component, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { MathUtils } from 'three';
import { detectQuality, supportsWebGL } from './quality';
import { MonolithCanvas } from './MonolithCanvas';
import { createMonolithAudio, type MonolithAudio, type MonolithSoundParams } from './audio';
import { monolith, resetMonolith, type MonolithPhase } from './runtime';
import { ACT_ANCHORS, ACT_COUNT, actIndex, actWeights, clamp01, createWeights, segmentFill } from './timeline';

const ENTER_MS = 1100;
/** Slow GPUs fall back to the atmospheric horizon if the scene has not painted yet. */
const WATCHDOG_MS = 6000;
/** Rendered frames before the scene counts as on screen (environment + shaders compiled). */
const FRAMES_BEFORE_ENTER = 3;
/** Remount the canvas after a context loss; fall back gracefully after this many. */
const MAX_CONTEXT_LOSSES = 2;

const ACT_INDICES = [0, 1, 2, 3] as const;

/** Index of the act anchor closest to a progress value. */
function nearestAnchor(p: number) {
  let best = 0;
  for (let i = 1; i < ACT_ANCHORS.length; i++) {
    if (Math.abs((ACT_ANCHORS[i] ?? 0) - p) < Math.abs((ACT_ANCHORS[best] ?? 0) - p)) best = i;
  }
  return best;
}

/** Keeps the stage usable if WebGL throws. */
class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function SoundIcon({ active }: { active: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-3.5"
    >
      <path d="M11 5 6 9H2v6h4l5 4V5Z" />
      {active ? (
        <>
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </>
      ) : (
        <>
          <path d="m22 9-6 6" />
          <path d="m16 9 6 6" />
        </>
      )}
    </svg>
  );
}

/**
 * Full-screen (`100dvh`), text-free stage for The Monolith.
 *
 * - Wheel, touch swipes and keyboard arrows scrub a single continuous progress arc (0 → 1).
 * - One rAF director damps progress and pointer state and updates the 4-step rail directly
 *   via DOM styles/attributes — React never re-renders while scrolling or interacting.
 */
export function MonolithStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [env] = useState(() => ({
    quality: detectQuality(),
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    touch: window.matchMedia('(pointer: coarse)').matches,
    webgl: supportsWebGL(),
  }));
  const [fallback, setFallback] = useState(() => !env.webgl);
  const [canvasKey, setCanvasKey] = useState(0);
  const [sound, setSound] = useState(false);
  const audio = useRef<MonolithAudio | null>(null);
  const timers = useRef<number[]>([]);
  const losses = useRef(0);

  const setPhase = useCallback((phase: MonolithPhase) => {
    monolith.phase = phase;
    stageRef.current?.setAttribute('data-phase', phase);
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  /** The scene is on screen (or in fallback): emerge from the mist, then reveal the chrome. */
  const begin = useCallback(() => {
    if (monolith.phase !== 'boot') return;
    setPhase('enter');
    later(() => {
      if (monolith.phase === 'enter') setPhase('live');
    }, env.reduced ? 0 : ENTER_MS);
  }, [env.reduced, later, setPhase]);

  const jump = useCallback((i: number) => {
    monolith.inertia = 0;
    monolith.target = ACT_ANCHORS[Math.min(ACT_COUNT - 1, Math.max(0, i))] ?? 0;
  }, []);

  // Initialise session state before first paint.
  useLayoutEffect(() => {
    resetMonolith({ quality: env.quality, reducedMotion: env.reduced, touch: env.touch });
    if (!env.webgl) begin();
    const pending = timers.current;
    return () => {
      pending.forEach((id) => window.clearTimeout(id));
      pending.length = 0;
    };
  }, [begin, env]);

  // Watchdog: never leave the screen black on slow GPUs.
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (monolith.phase !== 'boot') return;
      stageRef.current?.setAttribute('data-slow', '');
      begin();
    }, WATCHDOG_MS);
    return () => window.clearTimeout(id);
  }, [begin]);

  // Director: integrates input, damps progress + pointer, writes the 4-step rail. One rAF, zero React renders.
  useEffect(() => {
    const root = stageRef.current;
    if (!root) return;
    const fills = Array.from(root.querySelectorAll<HTMLElement>('[data-seg-fill]'));
    const segments = Array.from(root.querySelectorAll<HTMLElement>('[data-seg]'));
    const lastFill = fills.map(() => -1);
    const weights = createWeights();
    const soundParams: MonolithSoundParams = { split: 0, bloom: 0, halo: 0, shimmer: 0 };
    let act = 0;
    let sceneShown = false;
    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const r = monolith;
      if (!sceneShown && r.frames >= FRAMES_BEFORE_ENTER) {
        sceneShown = true;
        root.setAttribute('data-scene', '');
        begin();
      }

      // Touch flicks glide on, then settle.
      if (r.inertia !== 0) {
        r.target = clamp01(r.target + r.inertia * dt);
        r.inertia *= Math.exp(-3.4 * dt);
        if (Math.abs(r.inertia) < 0.003 || r.target === 0 || r.target === 1) r.inertia = 0;
      }
      // One weighted, frame-rate independent progress drives every act.
      r.progress = MathUtils.damp(r.progress, r.target, r.reducedMotion ? 9 : 3.2, dt);

      const p = r.pointer;
      const px = p.sx;
      const py = p.sy;
      p.sx = MathUtils.damp(p.sx, p.x, r.reducedMotion ? 14 : 7, dt);
      p.sy = MathUtils.damp(p.sy, p.y, r.reducedMotion ? 14 : 7, dt);
      p.speed = MathUtils.damp(p.speed, dt > 0 ? Math.hypot(p.sx - px, p.sy - py) / dt : 0, 5, dt);
      const present = p.touch ? p.down : now - p.movedAt < 1600;
      p.active = MathUtils.damp(p.active, present ? 1 : 0, present ? 5 : 1.6, dt);

      // Update the four-segment progress rail.
      for (let i = 0; i < fills.length; i++) {
        const f = Math.round(segmentFill(r.progress, i) * 1000) / 1000;
        if (f !== lastFill[i]) {
          lastFill[i] = f;
          fills[i]!.style.transform = `scaleX(${f})`;
        }
      }
      const next = actIndex(r.progress);
      if (next !== act) {
        act = next;
        root.setAttribute('data-act', String(next));
        segments.forEach((segment, k) => {
          if (k === next) segment.setAttribute('aria-current', 'step');
          else segment.removeAttribute('aria-current');
        });
      }

      if (audio.current) {
        actWeights(r.progress, weights);
        soundParams.split = weights.split;
        soundParams.bloom = weights.bloom;
        soundParams.halo = weights.halo;
        soundParams.shimmer = Math.min(1, p.speed * 0.6) * p.active;
        audio.current.update(soundParams);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [begin]);

  // Input: wheel, vertical touch swipes and keyboard scrub the arc; pointer parts the field.
  useEffect(() => {
    const root = stageRef.current;
    if (!root) return;
    const pointer = monolith.pointer;
    type Drag = { id: number; startX: number; startY: number; lastY: number; lastT: number; axis: 0 | 1 | 2; velocity: number };
    let drag: Drag | null = null;
    const span = () => Math.max(3600, window.innerHeight * 5);

    const aim = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = 1 - (e.clientY / window.innerHeight) * 2;
      pointer.movedAt = performance.now();
    };
    const onWheel = (e: WheelEvent) => {
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      monolith.inertia = 0;
      monolith.target = clamp01(monolith.target + (e.deltaY * unit) / span());
    };
    const onPointerDown = (e: PointerEvent) => {
      aim(e);
      if (e.pointerType === 'mouse') {
        pointer.touch = false;
        return;
      }
      pointer.touch = true;
      pointer.down = true;
      monolith.inertia = 0;
      drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, axis: 0, velocity: 0 };
    };
    const onPointerMove = (e: PointerEvent) => {
      aim(e);
      if (e.pointerType === 'mouse') {
        pointer.touch = false;
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      // Decide once per gesture: a vertical swipe scrubs the arc, a horizontal one only parts.
      if (drag.axis === 0 && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 10) {
        drag.axis = Math.abs(e.clientY - drag.startY) > Math.abs(e.clientX - drag.startX) * 1.1 ? 1 : 2;
      }
      if (drag.axis === 1) {
        const step = (drag.lastY - e.clientY) / (window.innerHeight * 3.2);
        monolith.target = clamp01(monolith.target + step);
        const seconds = Math.max(0.001, (e.timeStamp - drag.lastT) / 1000);
        drag.velocity = MathUtils.lerp(drag.velocity, step / seconds, 0.35);
      }
      drag.lastY = e.clientY;
      drag.lastT = e.timeStamp;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.axis === 1 && e.timeStamp - drag.lastT < 90) {
        monolith.inertia = MathUtils.clamp(drag.velocity, -1.2, 1.2);
      }
      drag = null;
      pointer.down = false;
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') pointer.movedAt = -1e9;
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, button') && (e.key === ' ' || e.key === 'Enter')) return;
      const at = nearestAnchor(monolith.target);
      const keys: Record<string, () => void> = {
        ArrowDown: () => jump(at + 1),
        PageDown: () => jump(at + 1),
        ' ': () => jump(at + 1),
        ArrowUp: () => jump(at - 1),
        PageUp: () => jump(at - 1),
        Home: () => jump(0),
        End: () => jump(ACT_COUNT - 1),
      };
      const action = keys[e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };

    root.addEventListener('wheel', onWheel, { passive: true });
    root.addEventListener('pointerdown', onPointerDown, { passive: true });
    root.addEventListener('pointermove', onPointerMove, { passive: true });
    root.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      root.removeEventListener('wheel', onWheel);
      root.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [jump]);

  // Procedural audio is created on the first user click and fully disposed on unmount.
  useEffect(
    () => () => {
      audio.current?.dispose();
      audio.current = null;
    },
    [],
  );

  const toggleSound = () => {
    audio.current ??= createMonolithAudio();
    if (!audio.current) return;
    audio.current.setEnabled(!sound);
    setSound(!sound);
  };

  const onSceneError = useCallback(() => {
    setFallback(true);
    begin();
  }, [begin]);

  const onContextLost = useCallback(() => {
    losses.current += 1;
    if (losses.current > MAX_CONTEXT_LOSSES) {
      setFallback(true);
      begin();
      return;
    }
    later(() => {
      setCanvasKey((key) => key + 1);
    }, 900);
  }, [begin, later]);

  return (
    <main
      ref={stageRef}
      data-phase="boot"
      data-act="0"
      data-fallback={fallback ? '' : undefined}
      className="monolith"
    >
      <div aria-hidden="true" className="monolith__veil" />
      <div aria-hidden="true" className="monolith__stage">
        {!fallback && (
          <SceneBoundary onError={onSceneError}>
            <MonolithCanvas key={canvasKey} quality={env.quality} onContextLost={onContextLost} />
          </SceneBoundary>
        )}
      </div>

      <div className="monolith__hud">
        <nav aria-label="Progress" className="monolith__segments">
          {ACT_INDICES.map((i) => (
            <button
              key={i}
              type="button"
              data-seg
              aria-current={i === 0 ? 'step' : undefined}
              aria-label={`Act ${i + 1}`}
              className="monolith-seg"
              onClick={() => jump(i)}
            >
              <span className="monolith-seg__track">
                <span data-seg-fill className="monolith-seg__fill" />
              </span>
            </button>
          ))}
        </nav>

        <button
          type="button"
          className="monolith-sound"
          aria-label="Toggle sound"
          aria-pressed={sound}
          onClick={toggleSound}
        >
          <SoundIcon active={sound} />
        </button>
      </div>
    </main>
  );
}
