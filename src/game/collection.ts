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

/** Takes one copy of each id away (an id listed twice loses two). Callers check there are enough. */
export function removeCopies(collection: Collection, cardIds: readonly string[]): Collection {
  const next: Record<string, number> = { ...collection };
  for (const id of cardIds) {
    const left = (next[id] ?? 0) - 1;
    if (left > 0) next[id] = left;
    else delete next[id];
  }
  return next;
}

/** Copies of one card beyond the first: the ones breeding can use. */
export function sparesOf(collection: Collection, cardId: string): number {
  return Math.max(0, copiesOf(collection, cardId) - 1);
}

/** Copies beyond the first of each card, in total: the duplicates breeding uses. */
export function spareCopies(collection: Collection): number {
  let spares = 0;
  for (const copies of Object.values(collection)) spares += Math.max(0, copies - 1);
  return spares;
}
