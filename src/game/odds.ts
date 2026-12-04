import type { CardDef, Rarity } from '@/features/cards/types';

import { cardsByRarity, RARITIES, type CardSet } from './card-set';
import { slotOdds, type PackRules, type PacksSince, type RarityOdds } from './draw-pack';

/*
 * Odds for the odds screen. Google Play requires showing them before a player
 * gets random items they paid for; free packs show them anyway.
 *
 * These are the base odds of one pack. The guarantees only ever raise a
 * player's luck above them, so the screen should mention them separately.
 */

/** The chance of each rarity, per slot, in reveal order. */
export function packOdds(set: CardSet, rules: PackRules): RarityOdds[] {
  const byRarity = cardsByRarity(set);
  return rules.slots.map((weights) => slotOdds(byRarity, weights));
}

/** The chance that one pack holds at least one card of `minRarity` or better. */
export function chanceOfAtLeast(set: CardSet, rules: PackRules, minRarity: Rarity): number {
  let none = 1;
  for (const odds of packOdds(set, rules)) {
    none *= 1 - RARITIES.reduce((sum, r) => sum + (r >= minRarity ? odds[r] : 0), 0);
  }
  return 1 - none;
}

export interface CardOdds {
  card: CardDef;
  /** The chance of this card in each slot, in reveal order. */
  perSlot: number[];
  /** The chance that one pack holds at least one copy. */
  perPack: number;
}

/** The chance of each card, in set order. */
export function cardOdds(set: CardSet, rules: PackRules): CardOdds[] {
  const byRarity = cardsByRarity(set);
  const slots = packOdds(set, rules);
  return set.cards.map((card) => {
    const perSlot = slots.map((odds) => odds[card.rarity] / byRarity[card.rarity].length);
    const perPack = 1 - perSlot.reduce((none, p) => none * (1 - p), 1);
    return { card, perSlot, perPack };
  });
}

export interface SlotGroup {
  /** First and last card in the run, counted from 1 in reveal order. */
  from: number;
  to: number;
  odds: RarityOdds;
}

/** Runs of cards in a row with identical odds, so the screen can say "Cards 1–3" once. */
export function groupSlots(slots: readonly RarityOdds[]): SlotGroup[] {
  const groups: SlotGroup[] = [];
  slots.forEach((odds, i) => {
    const last = groups.at(-1);
    if (last && RARITIES.every((r) => last.odds[r] === odds[r])) last.to = i + 1;
    else groups.push({ from: i + 1, to: i + 1, odds });
  });
  return groups;
}

export interface GuaranteeStatus {
  minRarity: Rarity;
  withinPacks: number;
  /** The most packs it can take from now: 1 means the next pack. */
  packsLeft: number;
}

/** Each guarantee the set can meet, and how far the player is from it. */
export function guaranteeStatus(set: CardSet, rules: PackRules, packsSince: PacksSince): GuaranteeStatus[] {
  const byRarity = cardsByRarity(set);
  return rules.guarantees
    .filter((g) => RARITIES.some((r) => r >= g.minRarity && byRarity[r].length > 0))
    .map((g) => ({
      minRarity: g.minRarity,
      withinPacks: g.withinPacks,
      packsLeft: Math.max(1, g.withinPacks - packsSince[g.minRarity]),
    }));
}
