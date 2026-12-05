/**
 * Card and guinea pig description types.
 *
 * A pig is drawn from parameters (layered vector shapes), never from a
 * per-card sprite, so every card is just data.
 */

/** Hair type. Decides the silhouette and hair overlay. Subset for the render test. */
export type Breed = 'american' | 'abyssinian' | 'peruvian' | 'teddy' | 'skinny';

/** Coat pattern. Decides which colored patches are clipped onto the coat. */
export type CoatPattern =
  | 'self'
  | 'dutch'
  | 'himalayan'
  | 'tortoiseshell'
  | 'tortAndWhite'
  | 'roan'
  | 'dalmatian'
  | 'agouti';

/** Card finish. Rarity comes from finishes, not from costlier art. */
export type Finish = 'plain' | 'goldFrame' | 'holo' | 'fullArt';

/** Rarity tier, shown as 1–5 pips. Higher is rarer. */
export type Rarity = 1 | 2 | 3 | 4 | 5;

export interface PigLook {
  breed: Breed;
  pattern: CoatPattern;
  /** Main coat (or skin) color. */
  base: string;
  /** Patch, point or spot color. */
  accent: string;
  /** Third color, used by tort-and-white. */
  accent2?: string;
  /** Seeds patch and spot placement so a card always looks the same. */
  seed: number;
}

export interface CardDef {
  id: string;
  /** Number within the set, shown as "No. 012". */
  number: number;
  name: string;
  /** Short subtitle, e.g. "Teddy · Himalayan". */
  subtitle: string;
  look: PigLook;
  /** Art window background gradient, top to bottom. */
  background: [string, string];
  rarity: Rarity;
  finish: Finish;
}
