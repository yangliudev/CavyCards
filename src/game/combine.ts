import type { ItemCard, Rarity } from '@/features/cards/types';

import { itemsOf, type CardSet } from './card-set';
import { copiesOf, type Collection } from './collection';
import { placedCopies, type Pen } from './herd';
import { pickOne, type Rng } from './random';

/*
 * Combining: what breeding is for guinea pigs, for items. A few spare copies
 * of items of one rarity combine into a random item one rarity up. A spare
 * is a copy beyond the first that isn't decorating the pen, so combining
 * never takes a player's last copy of an item, or one in the pen.
 *
 * Which spares go in makes no difference to what comes out, so the player
 * picks a rarity and the game picks the spares: those of the items the
 * player has most of.
 */

export interface CombineRules {
  /** Spare copies, all of one rarity, that make one rarer item. */
  copies: number;
}

/** Copies of an item that combining can use: beyond the first, and beyond those in the pen. */
export function itemSparesOf(collection: Collection, pen: Pen, cardId: string): number {
  return Math.max(0, copiesOf(collection, cardId) - Math.max(1, placedCopies(pen, cardId)));
}

/** The set's items of one rarity, in set order. */
function itemsOfRarity(set: CardSet, rarity: number): ItemCard[] {
  return itemsOf(set).filter((card) => card.rarity === rarity);
}

/** The rarity that items of `rarity` combine into, or null if the set has no items one rarity up. */
export function combinesInto(set: CardSet, rarity: Rarity): Rarity | null {
  const next = rarity + 1;
  return next <= 5 && itemsOfRarity(set, next).length > 0 ? (next as Rarity) : null;
}

/** The rarities whose items can be combined, commonest first. */
export function combinableRarities(set: CardSet): Rarity[] {
  const rarities = [...new Set(itemsOf(set).map((card) => card.rarity))].sort((a, b) => a - b);
  return rarities.filter((rarity) => combinesInto(set, rarity) !== null);
}

export interface CombineOdds {
  card: ItemCard;
  chance: number;
}

/** What combining items of `rarity` can make, each equally likely, in set order. Empty if nothing. */
export function combineOdds(set: CardSet, rarity: Rarity): CombineOdds[] {
  const into = combinesInto(set, rarity);
  if (into === null) return [];
  const cards = itemsOfRarity(set, into);
  return cards.map((card) => ({ card, chance: 1 / cards.length }));
}

/** The player's spare items of one rarity, in set order, with how many spares of each. */
export function itemSparesOfRarity(
  collection: Collection,
  pen: Pen,
  set: CardSet,
  rarity: Rarity,
): { card: ItemCard; spares: number }[] {
  return itemsOfRarity(set, rarity)
    .map((card) => ({ card, spares: itemSparesOf(collection, pen, card.id) }))
    .filter((entry) => entry.spares > 0);
}

/**
 * The spare copies a combine of `rarity` uses, one id per copy: each taken
 * from whichever item has the most spares left (the earlier in the set on a
 * tie), so the player keeps a spread of items. Null if there aren't enough.
 */
export function pickCombineInputs(
  collection: Collection,
  pen: Pen,
  set: CardSet,
  rarity: Rarity,
  rules: CombineRules,
): string[] | null {
  if (combinesInto(set, rarity) === null) return null;
  const left = itemSparesOfRarity(collection, pen, set, rarity);
  const total = left.reduce((sum, entry) => sum + entry.spares, 0);
  if (total < rules.copies) return null;
  const picked: string[] = [];
  while (picked.length < rules.copies) {
    let most = left[0];
    for (const entry of left) if (entry.spares > most.spares) most = entry;
    picked.push(most.card.id);
    most.spares -= 1;
  }
  return picked;
}

/** Picks the item a combine of `rarity` makes, or null if it can't. */
export function drawCombined(set: CardSet, rarity: Rarity, rng: Rng): ItemCard | null {
  const odds = combineOdds(set, rarity);
  return odds.length > 0 ? pickOne(odds, rng).card : null;
}

/** How many more times the player can combine items of `rarity` with the spares they have. */
export function combinesLeft(collection: Collection, pen: Pen, set: CardSet, rarity: Rarity, rules: CombineRules): number {
  if (combinesInto(set, rarity) === null) return 0;
  const spares = itemSparesOfRarity(collection, pen, set, rarity).reduce((sum, entry) => sum + entry.spares, 0);
  return Math.floor(spares / rules.copies);
}
