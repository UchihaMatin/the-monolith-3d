/*
 * Procedural sound for The Monolith: a warm sub-drone and a faint crystalline shimmer that
 * swells with the speed of the parted mineral field. No audio files; the reverb impulse is
 * synthesised. Muted by default, created on the first user gesture, fully disposed on unmount.
 */

export type MonolithSoundParams = {
  split: number;
  bloom: number;
  halo: number;
  /** 0 → 1 pointer activity in the field. */
  shimmer: number;
};

export type MonolithAudio = {
  setEnabled: (on: boolean) => void;
  update: (params: MonolithSoundParams) => void;
  dispose: () => void;
};

type AudioContextCtor = typeof AudioContext;

function impulse(ctx: BaseAudioContext, seconds: number, decay: number) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
  }
  return buffer;
}

export function createMonolithAudio(): MonolithAudio | null {
  const Ctor: AudioContextCtor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!Ctor) return null;

  const ctx = new Ctor();
  const sources: AudioScheduledSourceNode[] = [];
  const nodes: AudioNode[] = [];
  const keep = <T extends AudioNode>(node: T) => {
    nodes.push(node);
    return node;
  };

  const master = keep(ctx.createGain());
  master.gain.value = 0;
  master.connect(ctx.destination);

  // ---- Sub-drone: two beating sines an octave below the room, under a breathing low-pass ----
  const droneFilter = keep(ctx.createBiquadFilter());
  droneFilter.type = 'lowpass';
  droneFilter.frequency.value = 150;
  droneFilter.Q.value = 0.6;
  const droneGain = keep(ctx.createGain());
  droneGain.gain.value = 0.5;
  droneFilter.connect(droneGain).connect(master);

  const tone = (type: OscillatorType, frequency: number, detune: number, gain: number, destination: AudioNode) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    osc.detune.value = detune;
    const level = keep(ctx.createGain());
    level.gain.value = gain;
    osc.connect(level).connect(destination);
    osc.start();
    sources.push(osc);
    return level;
  };
  tone('sine', 55, 0, 0.42, droneFilter);
  tone('sine', 55, 6, 0.34, droneFilter);
  tone('triangle', 110, -4, 0.05, droneFilter);
  // The fifth opens with the dawn (Act IV).
  const fifth = tone('sine', 82.41, 0, 0, droneFilter);

  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoDepth = keep(ctx.createGain());
  lfoDepth.gain.value = 36;
  lfo.connect(lfoDepth).connect(droneFilter.frequency);
  lfo.start();
  sources.push(lfo);

  // ---- Glass shimmer: high partials through a synthesised hall ----
  const shimmerGain = keep(ctx.createGain());
  shimmerGain.gain.value = 0;
  const reverb = keep(ctx.createConvolver());
  reverb.buffer = impulse(ctx, 2.6, 2.4);
  const wet = keep(ctx.createGain());
  wet.gain.value = 0.7;
  shimmerGain.connect(master);
  shimmerGain.connect(reverb).connect(wet).connect(master);

  [1567.98, 2093, 2637.02, 3135.96].forEach((frequency, i) => {
    const panner = typeof ctx.createStereoPanner === 'function' ? keep(ctx.createStereoPanner()) : null;
    if (panner) {
      panner.pan.value = i % 2 ? 0.45 : -0.45;
      panner.connect(shimmerGain);
    }
    tone('sine', frequency, i % 2 ? 4 : -4, 0.055 / (i + 1), panner ?? shimmerGain);
  });

  let enabled = false;
  let suspendTimer = 0;
  let lastUpdate = 0;

  const ramp = (param: AudioParam, value: number, time: number) => {
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, time);
  };

  return {
    setEnabled(on) {
      enabled = on;
      window.clearTimeout(suspendTimer);
      if (on) {
        void ctx.resume().catch(() => undefined);
        ramp(master.gain, 0.2, 0.8);
      } else {
        ramp(master.gain, 0, 0.12);
        suspendTimer = window.setTimeout(() => void ctx.suspend().catch(() => undefined), 700);
      }
    },
    update({ split, bloom, halo, shimmer }) {
      if (!enabled) return;
      // ~15 updates per second are plenty for parameters that glide anyway.
      const now = performance.now();
      if (now - lastUpdate < 66) return;
      lastUpdate = now;
      ramp(droneFilter.frequency, 120 + split * 90 + halo * 70, 0.6);
      ramp(fifth.gain, halo * 0.3, 0.9);
      ramp(shimmerGain.gain, Math.min(1, shimmer) * bloom * (1 - halo * 0.6) * 0.16, 0.08);
    },
    dispose() {
      window.clearTimeout(suspendTimer);
      for (const source of sources) {
        try {
          source.stop();
        } catch {
          // Already stopped.
        }
        source.disconnect();
      }
      for (const node of nodes) node.disconnect();
      void ctx.close().catch(() => undefined);
    },
  };
}
