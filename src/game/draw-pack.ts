import type { CardDef, Rarity } from '@/features/cards/types';

import { cardsByRarity, RARITIES, type CardSet, type CardsByRarity } from './card-set';
import { pickOne, pickWeighted, type Rng } from './random';

/** Relative weight of each rarity for one card slot. Only the ratios matter. */
export type RarityWeights = Readonly<Record<Rarity, number>>;

/**
 * Bad-luck protection: every run of `withinPacks` packs in a row holds at
 * least one card of `minRarity` or better. When a run is about to end without
 * one, that pack's last card is drawn from those rarities only.
 */
export interface Guarantee {
  minRarity: Rarity;
  withinPacks: number;
}

/**
 * Now and then a pack is lucky: every slot draws from richer odds instead.
 * The odds screen shows the chance and the lucky odds too.
 */
export interface LuckyPackRules {
  /** The chance that a pack is lucky, 0..1. */
  chance: number;
  /** One weight table per card, like PackRules.slots, and the same length. */
  slots: readonly RarityWeights[];
}

export interface PackRules {
  /** One weight table per card, in reveal order. Its length is the pack size. */
  slots: readonly RarityWeights[];
  guarantees: readonly Guarantee[];
  lucky?: LuckyPackRules;
}

/**
 * For each rarity, how many packs in a row have now gone without a card of
 * that rarity or better. The guarantees read this.
 */
export type PacksSince = Readonly<Record<Rarity, number>>;

export const NO_PACKS_YET: PacksSince = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

export type RarityOdds = Readonly<Record<Rarity, number>>;

const EQUAL_WEIGHTS: RarityWeights = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 };

/**
 * The chance of each rarity in one slot, as actually drawn from this set.
 * Rarities below `minRarity`, and rarities the set has no cards of, get 0;
 * the rest keep their weights' ratios and add up to 1. All zeros if nothing
 * is left. The odds screen uses this too, so the odds it shows are exactly
 * the ones the draw uses.
 */
export function slotOdds(byRarity: CardsByRarity, weights: RarityWeights, minRarity: Rarity = 1): RarityOdds {
  const usable = (r: Rarity) => (r >= minRarity && byRarity[r].length > 0 ? Math.max(0, weights[r]) : 0);
  const total = RARITIES.reduce((sum, r) => sum + usable(r), 0);
  const odds: Record<Rarity, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (total > 0) for (const r of RARITIES) odds[r] = usable(r) / total;
  return odds;
}

/** The rarest guarantee that has to fire on this pack, or null if none does. */
function dueGuarantee(rules: PackRules, packsSince: PacksSince, byRarity: CardsByRarity): Rarity | null {
  let due: Rarity | null = null;
  for (const g of rules.guarantees) {
    const reachable = RARITIES.some((r) => r >= g.minRarity && byRarity[r].length > 0);
    const runEndsNow = packsSince[g.minRarity] + 1 >= g.withinPacks;
    if (reachable && runEndsNow && (due === null || g.minRarity > due)) due = g.minRarity;
  }
  return due;
}

export interface PackDraw {
  cards: CardDef[];
  /** Counts to save and pass to the next draw. */
  packsSince: PacksSince;
  /** The minimum rarity a guarantee forced onto the last card, or null if none fired. */
  guaranteed: Rarity | null;
  /** It drew from the lucky odds. */
  lucky: boolean;
}

/**
 * Draws one pack: first whether it's lucky, then for each slot a rarity from
 * that slot's odds, then a card of that rarity, each equally likely. Cards
 * can repeat within a pack.
 */
export function drawPack(set: CardSet, rules: PackRules, packsSince: PacksSince, rng: Rng): PackDraw {
  const byRarity = cardsByRarity(set);
  const guaranteed = dueGuarantee(rules, packsSince, byRarity);
  const lastSlot = rules.slots.length - 1;
  const lucky = rules.lucky !== undefined && rng() < rules.lucky.chance;
  const slots = lucky && rules.lucky ? rules.lucky.slots : rules.slots;

  const cards = slots.map((weights, slot) => {
    let odds = slotOdds(byRarity, weights);
    if (slot === lastSlot && guaranteed !== null) {
      odds = slotOdds(byRarity, weights, guaranteed);
      // This slot never gives the guaranteed rarities: weight them equally instead.
      if (RARITIES.every((r) => odds[r] === 0)) odds = slotOdds(byRarity, EQUAL_WEIGHTS, guaranteed);
    }
    if (RARITIES.every((r) => odds[r] === 0)) {
      throw new Error(`Slot ${slot + 1} cannot draw any card from set "${set.id}"`);
    }
    const rarity = pickWeighted(RARITIES, RARITIES.map((r) => odds[r]), rng);
    return pickOne(byRarity[rarity], rng);
  });

  const best = Math.max(...cards.map((card) => card.rarity));
  const next: Record<Rarity, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of RARITIES) next[r] = best >= r ? 0 : packsSince[r] + 1;

  return { cards, packsSince: next, guaranteed, lucky };
}
