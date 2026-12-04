/**
 * A source of floats in [0, 1). Game logic takes one as an argument instead
 * of calling Math.random, so tests can replay exact draws.
 */
export type Rng = () => number;

/** Seeded PRNG (mulberry32): the same seed always gives the same sequence. */
export function seededRandom(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Picks one item with probability proportional to its weight. Items with a
 * weight of 0 or less are never picked. Throws if no item has a positive weight.
 */
export function pickWeighted<T>(items: readonly T[], weights: readonly number[], rng: Rng): T {
  let total = 0;
  for (let i = 0; i < items.length; i++) total += Math.max(0, weights[i]);
  if (!(total > 0)) throw new Error('pickWeighted: no item has a positive weight');

  let r = rng() * total;
  let last = -1;
  for (let i = 0; i < items.length; i++) {
    if (!(weights[i] > 0)) continue;
    last = i;
    r -= weights[i];
    if (r < 0) return items[i];
  }
  // Only reached through floating-point rounding when rng() is just under 1.
  return items[last];
}

/** Picks one item, each equally likely. Throws on an empty list. */
export function pickOne<T>(items: readonly T[], rng: Rng): T {
  if (items.length === 0) throw new Error('pickOne: no items');
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
}
