import type { CardDef } from '@/features/cards/types';

import type { CardSet } from './card-set';

/** Copies owned of each card, by card id. Cards never pulled are absent. */
export type Collection = Readonly<Record<string, number>>;

export function copiesOf(collection: Collection, cardId: string): number {
  return collection[cardId] ?? 0;
}

export function addCards(collection: Collection, cards: readonly CardDef[]): Collection {
  const next: Record<string, number> = { ...collection };
  for (const card of cards) next[card.id] = (next[card.id] ?? 0) + 1;
  return next;
}

/** Ids of the cards the collection has no copy of yet, each once, in pack order. */
export function newCardIds(collection: Collection, cards: readonly CardDef[]): string[] {
  const ids: string[] = [];
  for (const card of cards) {
    if (copiesOf(collection, card.id) === 0 && !ids.includes(card.id)) ids.push(card.id);
  }
  return ids;
}

/** How many of the set's cards the player has at least one copy of. */
export function progressInSet(collection: Collection, set: CardSet): { owned: number; total: number } {
  const owned = set.cards.filter((card) => copiesOf(collection, card.id) > 0).length;
  return { owned, total: set.cards.length };
}

/** Copies beyond the first of each card: the duplicates breeding will use. */
export function spareCopies(collection: Collection): number {
  let spares = 0;
  for (const copies of Object.values(collection)) spares += Math.max(0, copies - 1);
  return spares;
}
