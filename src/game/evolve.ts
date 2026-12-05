import type { PigCard } from '@/features/cards/types';

import { likeness, type BreedingRules } from './breeding';
import { pigsOf, type CardSet } from './card-set';
import { pickWeighted, type Rng } from './random';

/*
 * Evolving: a guinea pig that has grown up in the herd becomes a rarer card.
 * It's a guinea pig of the next rarity up that the set has, likelier the more
 * it takes after the one evolving (hair type and coat pattern), weighed the
 * same way breeding weighs a baby. The player keeps the original card.
 */

export interface EvolveOdds {
  card: PigCard;
  chance: number;
}

/** The next rarity above `from` that the set has guinea pigs of, or null at the top. */
function nextRarityPigs(set: CardSet, from: PigCard): PigCard[] {
  const higher = pigsOf(set).filter((card) => card.rarity > from.rarity);
  if (higher.length === 0) return [];
  const next = Math.min(...higher.map((card) => card.rarity));
  return higher.filter((card) => card.rarity === next);
}

/** Whether the set has any rarer guinea pig for `from` to become. */
export function canEvolveFurther(set: CardSet, from: PigCard): boolean {
  return nextRarityPigs(set, from).length > 0;
}

/**
 * What `from` might evolve into, with chances adding up to 1, in set order.
 * Guinea pigs in `exclude` (already in the herd) are left out, unless that
 * would leave none. Empty at the top rarity.
 */
export function evolveOdds(set: CardSet, from: PigCard, rules: BreedingRules, exclude: readonly string[] = []): EvolveOdds[] {
  const next = nextRarityPigs(set, from);
  const open = next.filter((card) => !exclude.includes(card.id));
  const pool = open.length > 0 ? open : next;
  const weights = pool.map((card) => likeness(card, from, from, rules));
  const total = weights.reduce((sum, w) => sum + w, 0);
  return pool.map((card, i) => ({ card, chance: total > 0 ? weights[i] / total : 1 / pool.length }));
}

/** Picks what `from` evolves into, or null at the top rarity. */
export function drawEvolution(
  set: CardSet,
  from: PigCard,
  rules: BreedingRules,
  exclude: readonly string[],
  rng: Rng,
): PigCard | null {
  const odds = evolveOdds(set, from, rules, exclude);
  if (odds.length === 0) return null;
  return pickWeighted(
    odds.map((o) => o.card),
    odds.map((o) => o.chance),
    rng,
  );
}
