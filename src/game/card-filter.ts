import type { Breed, CardDef, CoatPattern, Rarity } from '@/features/cards/types';

import { copiesOf, sparesOf, type Collection } from './collection';
import { itemSparesOf } from './combine';
import { basicOf, type Pen, type PenBasic } from './herd';

/*
 * The binder's filters. A card shows when it passes every part that's set;
 * within a part, any of the chosen values will do ("Silkie or Texel").
 *
 * Hair, coat and pen basic are what a card looks like, which a card not found
 * yet keeps to itself (its slot is a plain silhouette, and other screens call
 * it "Not found yet"), so those only match cards the player has. Type and
 * rarity are no secret: the slot's silhouette shows the type, and the odds
 * screen lists every card's rarity.
 */

/** Which cards, by what the player has of them. */
export type Show = 'all' | 'found' | 'missing' | 'spares';

export type TypeFilter = 'all' | CardDef['kind'];

export interface CardFilter {
  show: Show;
  type: TypeFilter;
  /** Empty means any. */
  rarities: readonly Rarity[];
  /** Hair types. Guinea pigs only. */
  breeds: readonly Breed[];
  /** Coat patterns. Guinea pigs only. */
  patterns: readonly CoatPattern[];
  /** Pen basics. Items only. */
  basics: readonly PenBasic[];
}

export const NO_FILTER: CardFilter = { show: 'all', type: 'all', rarities: [], breeds: [], patterns: [], basics: [] };

/** The parts of the filter that pick several values. */
export type ChoiceKey = 'rarities' | 'breeds' | 'patterns' | 'basics';
type ChoiceValue<K extends ChoiceKey> = CardFilter[K][number];

/** Whether a card has a copy to spare: to breed with, or for an item, to combine (copies in the pen don't count). */
export function hasSpare(card: CardDef, collection: Collection, pen: Pen): boolean {
  return card.kind === 'pig' ? sparesOf(collection, card.id) > 0 : itemSparesOf(collection, pen, card.id) > 0;
}

/** Whether the filter asks about hair, coat or pen basic, which only cards the player has show. */
export function asksLooks(filter: CardFilter): boolean {
  return filter.breeds.length > 0 || filter.patterns.length > 0 || filter.basics.length > 0;
}

export function matchesFilter(card: CardDef, filter: CardFilter, collection: Collection, pen: Pen): boolean {
  const found = copiesOf(collection, card.id) > 0;
  if (filter.show === 'found' && !found) return false;
  if (filter.show === 'missing' && found) return false;
  if (filter.show === 'spares' && !hasSpare(card, collection, pen)) return false;
  if (filter.type !== 'all' && card.kind !== filter.type) return false;
  if (filter.rarities.length > 0 && !filter.rarities.includes(card.rarity)) return false;
  if (!asksLooks(filter)) return true;
  if (!found) return false;
  if (card.kind === 'pig') {
    if (filter.basics.length > 0) return false;
    if (filter.breeds.length > 0 && !filter.breeds.includes(card.look.breed)) return false;
    if (filter.patterns.length > 0 && !filter.patterns.includes(card.look.pattern)) return false;
    return true;
  }
  if (filter.breeds.length > 0 || filter.patterns.length > 0) return false;
  const basic = basicOf(card);
  return basic !== null && filter.basics.includes(basic);
}

/** The cards that pass the filter, in the order given. */
export function filterCards<C extends CardDef>(
  cards: readonly C[],
  filter: CardFilter,
  collection: Collection,
  pen: Pen,
): C[] {
  return cards.filter((card) => matchesFilter(card, filter, collection, pen));
}

/** How many parts beyond `show` are set (type, rarity, hair, coat, basic): the count on the Filters button. */
export function filterCount(filter: CardFilter): number {
  return (
    (filter.type !== 'all' ? 1 : 0) +
    (filter.rarities.length > 0 ? 1 : 0) +
    (filter.breeds.length > 0 ? 1 : 0) +
    (filter.patterns.length > 0 ? 1 : 0) +
    (filter.basics.length > 0 ? 1 : 0)
  );
}

/** Whether anything is filtered at all. */
export function isFiltering(filter: CardFilter): boolean {
  return filter.show !== 'all' || filterCount(filter) > 0;
}

/** Shows `show`. Missing cards don't show their looks, so choosing them drops any hair, coat or basic. */
export function withShow(filter: CardFilter, show: Show): CardFilter {
  return show === 'missing' ? { ...filter, show, breeds: [], patterns: [], basics: [] } : { ...filter, show };
}

/**
 * Shows one type of card. Hair and coat belong to guinea pigs and basics to
 * items, so choosing a type drops the other's; going back to both types
 * drops all three, since any of them would quietly keep to one type.
 */
export function withType(filter: CardFilter, type: TypeFilter): CardFilter {
  if (type === 'pig') return { ...filter, type, basics: [] };
  if (type === 'item') return { ...filter, type, breeds: [], patterns: [] };
  return { ...filter, type, breeds: [], patterns: [], basics: [] };
}

/**
 * Adds a value to one of the multi-choice parts, or takes it out if it's
 * there. A hair or coat narrows the type to guinea pigs, and a basic to
 * items, the way choosing that type would.
 */
export function toggleChoice<K extends ChoiceKey>(filter: CardFilter, key: K, value: ChoiceValue<K>): CardFilter {
  const current = filter[key] as readonly ChoiceValue<K>[];
  const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
  const changed = { ...filter, [key]: next };
  if (next.length === 0) return changed;
  if (key === 'breeds' || key === 'patterns') return withType(changed, 'pig');
  if (key === 'basics') return withType(changed, 'item');
  return changed;
}
