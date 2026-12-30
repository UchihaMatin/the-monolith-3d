/*
 * Mineral palette of The Monolith. Raw values mirrored from the
 * `--color-void-*`, `--color-basalt-*`, `--color-titanium-*`, `--color-glacier-*` and
 * `--color-champagne-*` tokens in `src/index.css`. Keep both in sync.
 */
export const PALETTE = {
  /** Void and atmospheric depth. */
  void: '#06080d',
  mist: '#0d1320',
  /** Matte dark basalt (architectural body). */
  basalt: '#111622',
  /** Brushed cold titanium. */
  titanium: '#9aa7b8',
  /** Smoked glacier glass and its light. */
  glacier: '#d6ecf8',
  /** The single warm accent. */
  champagne: '#e5c48b',
  /** Mineral dust tones. */
  pearl: '#eef1f4',
  silver: '#c3cfdb',
} as const;
