import { isItem, isPig, type CardDef, type ItemCard, type PigCard, type Rarity } from '@/features/cards/types';

/** Every rarity, commonest first. */
export const RARITIES: readonly Rarity[] = [1, 2, 3, 4, 5];

/** Which illustration a set's packs carry. Each set brings its own. */
export type PackArtKind = 'meetTheHerd';

/** How a set's packs look: every set has its own stylized wrapper. */
export interface PackDesign {
  /** The set's name as printed on the pack, e.g. "MEET THE HERD". */
  title: string;
  /** Small print under the art, e.g. "Set 1 · 5 cards". */
  subtitle: string;
  /** Foil wrapper colors, blended diagonally. */
  wrapper: readonly string[];
  /** Ink for the title and the brand. */
  ink: string;
  /** The color of the label's emblem and its ring. */
  emblem: { fill: string; ring: string };
  art: PackArtKind;
}

/** A fixed, curated set of cards: the unit a player completes. */
export interface CardSet {
  id: string;
  name: string;
  /** Guinea pigs and items together. Packs draw from all of them alike. */
  cards: readonly CardDef[];
  pack: PackDesign;
}

export type CardsByRarity = Readonly<Record<Rarity, readonly CardDef[]>>;

/** The set's cards grouped by rarity, each group in set order. */
export function cardsByRarity(set: CardSet): CardsByRarity {
  return groupByRarity(set.cards);
}

export function groupByRarity<C extends CardDef>(cards: readonly C[]): Readonly<Record<Rarity, readonly C[]>> {
  const groups: Record<Rarity, C[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  for (const card of cards) groups[card.rarity].push(card);
  return groups;
}

/** The set's guinea pigs, in set order: what breeding, evolving, the herd and shows use. */
export function pigsOf(set: CardSet): PigCard[] {
  return set.cards.filter(isPig);
}

/** The set's items, in set order: what decorates the pen. */
export function itemsOf(set: CardSet): ItemCard[] {
  return set.cards.filter(isItem);
}

export function cardIn(set: CardSet, id: string): CardDef | undefined {
  return set.cards.find((card) => card.id === id);
}

export function pigIn(set: CardSet, id: string): PigCard | undefined {
  const card = cardIn(set, id);
  return card && isPig(card) ? card : undefined;
}

export function itemIn(set: CardSet, id: string): ItemCard | undefined {
  const card = cardIn(set, id);
  return card && isItem(card) ? card : undefined;
}
