/**
 * Card and guinea pig description types.
 *
 * A pig is drawn from parameters (layered vector shapes), never from a
 * per-card sprite, so every card is just data. Items are drawn the same way,
 * one drawing per kind of item.
 */

/** Hair type. Decides the silhouette and hair overlay. */
export type Breed = 'american' | 'abyssinian' | 'teddy' | 'peruvian' | 'silkie' | 'texel' | 'coronet' | 'skinny';

/** Coat pattern. Decides which colored patches are clipped onto the coat. */
export type CoatPattern =
  | 'self'
  | 'dutch'
  | 'himalayan'
  | 'tortoiseshell'
  | 'tortAndWhite'
  | 'roan'
  | 'dalmatian'
  | 'agouti'
  | 'brindle';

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

/** What every card has, guinea pig or item. */
interface CardBase {
  id: string;
  /** Number within the set, shown as "No. 012". */
  number: number;
  name: string;
  /** Short subtitle, e.g. "Teddy · Himalayan". */
  subtitle: string;
  /** Art window background gradient, top to bottom. */
  background: [string, string];
  rarity: Rarity;
  finish: Finish;
}

/**
 * A guinea pig doing something, drawn on its card: full-art cards are named
 * for these behaviors. Only the card shows it; in the herd it's like any other.
 */
export type Pose = 'popcorn' | 'zoomies' | 'wheek' | 'rumble' | 'flop' | 'purr';

/** A guinea pig card: it can live in the herd, breed and evolve. */
export interface PigCard extends CardBase {
  kind: 'pig';
  look: PigLook;
  /** What it's doing on its card; standing still if not given. */
  pose?: Pose;
}

/** Something for the pen. Decides the drawing. */
export type ItemKind =
  | 'hay'
  | 'pellets'
  | 'carrots'
  | 'bottle'
  | 'peaflakes'
  | 'dandelions'
  | 'willowBall'
  | 'hideyHouse'
  | 'tunnel'
  | 'hammock'
  | 'box'
  | 'paperBall'
  | 'chewSticks'
  | 'cucumber'
  | 'hayRack'
  | 'bridge'
  | 'fleece'
  | 'cuddleCup'
  | 'herbs'
  | 'castle';

/** An item card: it decorates the herd's pen, and rarer items make it comfier. */
export interface ItemCard extends CardBase {
  kind: 'item';
  item: ItemKind;
}

export type CardDef = PigCard | ItemCard;

export function isPig(card: CardDef): card is PigCard {
  return card.kind === 'pig';
}

export function isItem(card: CardDef): card is ItemCard {
  return card.kind === 'item';
}
