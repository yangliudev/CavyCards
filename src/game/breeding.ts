import type { PigCard, PigLook } from '@/features/cards/types';

import { groupByRarity, pigsOf, RARITIES, type CardSet } from './card-set';
import { sparesOf, type Collection } from './collection';
import { slotOdds, type RarityOdds, type RarityWeights } from './draw-pack';
import { pickWeighted, type Rng } from './random';

/*
 * Breeding: pair two guinea pig cards the player has spare copies of, and get
 * a baby guinea pig card from the set. Each parent uses up one spare copy,
 * never the last one. Items don't breed.
 *
 * The baby's rarity is rolled first, from fixed odds. Then it's a card of that
 * rarity, likelier the more of its traits the parents have. So choosing
 * parents is a way to aim for the cards you're missing, and the set stays a
 * fixed thing to complete.
 */

export interface BreedingRules {
  /** The baby's rarity odds, the same whoever the parents are. */
  rarity: RarityWeights;
  /**
   * How likely a baby is to have a trait neither parent has, next to one
   * parent having it (0.5) or both (1). Above 0, so every card of the rolled
   * rarity can still come up.
   */
  newTraitWeight: number;
}

/** The traits a baby inherits: hair type and coat pattern. */
export const TRAITS = ['breed', 'pattern'] as const satisfies readonly (keyof PigLook)[];

/**
 * How much `card` takes after the parents: per trait, the share of parents
 * with it, plus a little. Evolving uses it too, with one guinea pig as both.
 */
export function likeness(card: PigCard, a: PigCard, b: PigCard, rules: BreedingRules): number {
  let weight = 1;
  for (const trait of TRAITS) {
    const value = card.look[trait];
    const share = ((a.look[trait] === value ? 1 : 0) + (b.look[trait] === value ? 1 : 0)) / 2;
    weight *= share + rules.newTraitWeight;
  }
  return weight;
}

/** The chance of each rarity for a baby. Rarities the set has no guinea pigs of drop out. */
export function babyRarityOdds(set: CardSet, rules: BreedingRules): RarityOdds {
  return slotOdds(groupByRarity(pigsOf(set)), rules.rarity);
}

export interface BabyOdds {
  card: PigCard;
  chance: number;
}

/**
 * The chance of each guinea pig being the baby of `a` and `b`, in set order;
 * they add up to 1. The draw uses this too, so the odds shown are exactly the odds.
 */
export function babyOdds(set: CardSet, rules: BreedingRules, a: PigCard, b: PigCard): BabyOdds[] {
  const pigs = pigsOf(set);
  const byRarity = groupByRarity(pigs);
  const rarityOdds = slotOdds(byRarity, rules.rarity);
  const chances = new Map<string, number>();
  for (const r of RARITIES) {
    const cards = byRarity[r];
    const weights = cards.map((card) => likeness(card, a, b, rules));
    const total = weights.reduce((sum, w) => sum + w, 0);
    cards.forEach((card, i) => {
      // With no likeness at all (only if newTraitWeight is 0), every card is equally likely.
      const share = total > 0 ? weights[i] / total : 1 / cards.length;
      chances.set(card.id, rarityOdds[r] * share);
    });
  }
  return pigs.map((card) => ({ card, chance: chances.get(card.id) ?? 0 }));
}

/** Picks the baby of `a` and `b`. */
export function drawBaby(set: CardSet, rules: BreedingRules, a: PigCard, b: PigCard, rng: Rng): PigCard {
  const odds = babyOdds(set, rules, a, b);
  return pickWeighted(
    odds.map((o) => o.card),
    odds.map((o) => o.chance),
    rng,
  );
}

/**
 * The ids, in order, as far as the player's spare copies cover them: an id
 * listed twice needs two spares. A choice of parents shrinks to this when
 * the collection changes under it.
 */
export function coveredBySpares(collection: Collection, cardIds: readonly string[]): string[] {
  const used = new Map<string, number>();
  return cardIds.filter((id) => {
    const n = (used.get(id) ?? 0) + 1;
    used.set(id, n);
    return n <= sparesOf(collection, id);
  });
}

/** Whether the player has the spare copies to pair these two (the same card twice takes two spares). */
export function canBreed(collection: Collection, aId: string, bId: string): boolean {
  return coveredBySpares(collection, [aId, bId]).length === 2;
}

/** Spare copies of the set's guinea pigs, in total: what breeding can use. Items don't count. */
export function pigSpares(collection: Collection, set: CardSet): number {
  return pigsOf(set).reduce((sum, card) => sum + sparesOf(collection, card.id), 0);
}

/** How many more times the player can pair these two with the spares they have. */
export function breedsLeft(collection: Collection, aId: string, bId: string): number {
  if (aId === bId) return Math.floor(sparesOf(collection, aId) / 2);
  return Math.min(sparesOf(collection, aId), sparesOf(collection, bId));
}
