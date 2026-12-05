/*
 * Where things go in the pen. The pen is a row of areas, each as wide as the
 * pen on screen, and the player swipes between them. Positions here are in
 * pen coordinates: x runs across every area, from the left of the first.
 */

/** Where guinea pigs can stand: the floor below the back of the pen. */
export function floorTop(h: number): number {
  return h * 0.2;
}

/** Guinea pig and item drawings are 200 × 140. */
export const ART_ASPECT = 0.7;

/** How far down a drawing its ground line is, as a share of its height (about 124 of 140). */
export const GROUND = 0.89;

/**
 * The decoration spots in each area, as fractions of the area: the middle of
 * the spot and the ground line an item stands on. Three along the back, one
 * in the middle, two at the front. The rules give each area this many spots.
 */
export const SPOTS: readonly { x: number; ground: number }[] = [
  { x: 0.17, ground: 0.27 },
  { x: 0.5, ground: 0.25 },
  { x: 0.83, ground: 0.27 },
  { x: 0.5, ground: 0.64 },
  { x: 0.17, ground: 0.97 },
  { x: 0.83, ground: 0.97 },
];

/** A guinea pig's drawn width in an area of `w` × `h`. */
export function pigWidth(w: number, h: number): number {
  return Math.min(w * 0.27, h * 0.36);
}

/** An item's drawn width in an area of `w` × `h`. */
export function itemWidth(w: number, h: number): number {
  return Math.min(w * 0.3, h * 0.36);
}

/**
 * The box an item in `spot` is drawn in, in pen coordinates, with the ground
 * line it stands on (for drawing things nearer the front over it). Spots are
 * numbered area by area.
 */
export function spotBox(spot: number, w: number, h: number) {
  const area = Math.floor(spot / SPOTS.length);
  const { x, ground } = SPOTS[spot % SPOTS.length];
  const itemW = itemWidth(w, h);
  const itemH = itemW * ART_ASPECT;
  return { x: area * w + x * w - itemW / 2, y: ground * h - itemH * GROUND, w: itemW, h: itemH, ground: ground * h };
}
