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

export interface GameRules {
  set: CardSet;
  pack: PackRules;
  timer: PackTimerRules;
}

export const GAME_RULES: GameRules = {
  set: PLACEHOLDER_SET,
  pack: PACK_RULES,
  timer: PACK_TIMER_RULES,
};
