import type { CardDef, Rarity } from '@/features/cards/types';

/** Every rarity, commonest first. */
export const RARITIES: readonly Rarity[] = [1, 2, 3, 4, 5];

/** A fixed, curated set of cards: the unit a player completes. */
export interface CardSet {
  id: string;
  name: string;
  cards: readonly CardDef[];
}

export type CardsByRarity = Readonly<Record<Rarity, readonly CardDef[]>>;

/** The set's cards grouped by rarity, each group in set order. */
export function cardsByRarity(set: CardSet): CardsByRarity {
  const groups: Record<Rarity, CardDef[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  for (const card of set.cards) groups[card.rarity].push(card);
  return groups;
}
