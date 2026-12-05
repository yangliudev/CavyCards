import type { BreedingRules } from './breeding';
import type { CardSet } from './card-set';
import type { PackRules, RarityWeights } from './draw-pack';
import type { PackTimerRules } from './pack-timer';
import { PLACEHOLDER_SET } from './sets/placeholder-set';

/*
 * Every tunable number in the game, in one place.
 *
 * PLACEHOLDERS: the odds, guarantees, timer and set below are not decided yet
 * (docs/game-design-brief.md, section 3). They're here so the logic can be
 * built and tested; change them freely.
 */

const HOUR = 60 * 60 * 1000;

// Rarity 1 is the commonest; 3 is a gold frame and 4 a holo in the placeholder set.
const EARLY_SLOT: RarityWeights = { 1: 80, 2: 20, 3: 0, 4: 0 };
const FOURTH_SLOT: RarityWeights = { 1: 0, 2: 70, 3: 25, 4: 5 };
const LAST_SLOT: RarityWeights = { 1: 0, 2: 50, 3: 38, 4: 12 };

export const PACK_RULES: PackRules = {
  slots: [EARLY_SLOT, EARLY_SLOT, EARLY_SLOT, FOURTH_SLOT, LAST_SLOT],
  guarantees: [
    { minRarity: 3, withinPacks: 3 },
    { minRarity: 4, withinPacks: 15 },
  ],
};

export const PACK_SIZE = PACK_RULES.slots.length;

/** Two free packs a day, and they stop piling up at two. */
export const PACK_TIMER_RULES: PackTimerRules = { intervalMs: 12 * HOUR, maxStored: 2 };

/**
 * A baby is usually common, sometimes gold or holo. Within the rolled rarity,
 * each trait (hair type, coat pattern) weighs 0.1 if no parent has it, 0.6 if
 * one does and 1.1 if both do, multiplied together. So a card with one
 * parent's hair type and the other's pattern is 36 times as likely as a card
 * that shares nothing with them.
 */
export const BREEDING_RULES: BreedingRules = {
  rarity: { 1: 50, 2: 35, 3: 12, 4: 3 },
  newTraitWeight: 0.1,
};

export interface GameRules {
  set: CardSet;
  pack: PackRules;
  timer: PackTimerRules;
  breeding: BreedingRules;
}

export const GAME_RULES: GameRules = {
  set: PLACEHOLDER_SET,
  pack: PACK_RULES,
  timer: PACK_TIMER_RULES,
  breeding: BREEDING_RULES,
};
