/**
 * Quick taps in a row on a hidden spot, like Android's "tap the build
 * number seven times". Opens Settings' cheat menu.
 */
export interface Taps {
  readonly count: number;
  /** When the last tap in the row landed. */
  readonly at: number;
}

export const NO_TAPS: Taps = { count: 0, at: 0 };

/** How many taps in a row it takes. */
export const TAPS_NEEDED = 7;

/** The longest pause between two taps that still counts as "in a row". */
export const TAP_GAP_MS = 1500;

/**
 * Counts one more tap at `now`. `done` is true on the tap that completes the
 * row; the count then starts again.
 */
export function countTap(taps: Taps, now: number): { taps: Taps; done: boolean } {
  const count = now - taps.at <= TAP_GAP_MS ? taps.count + 1 : 1;
  if (count >= TAPS_NEEDED) return { taps: NO_TAPS, done: true };
  return { taps: { count, at: now }, done: false };
}
