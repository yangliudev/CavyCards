import type { BreedingRules } from './breeding';
import type { CardSet } from './card-set';
import type { PackRules, RarityWeights } from './draw-pack';
import type { GoalRules } from './goals';
import type { HerdRules } from './herd';
import type { PackTimerRules } from './pack-timer';
import { PLACEHOLDER_SET } from './sets/placeholder-set';
import type { ShowRules } from './show';
import type { TreatRules } from './treats';

/*
 * Every tunable number in the game, in one place.
 *
 * PLACEHOLDERS: none of these are decided yet (docs/game-design-brief.md,
 * section 4). They're here so the logic can be built and tested; change them
 * freely.
 */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// Rarity 1 is the commonest; 3 is a gold frame, 4 a holo and 5 full art.
const EARLY_SLOT: RarityWeights = { 1: 80, 2: 20, 3: 0, 4: 0, 5: 0 };
const FOURTH_SLOT: RarityWeights = { 1: 0, 2: 70, 3: 25, 4: 4, 5: 1 };
const LAST_SLOT: RarityWeights = { 1: 0, 2: 50, 3: 36, 4: 10, 5: 4 };

// A lucky pack: nothing below rarity 2, and a much better shot at holo and full art.
const LUCKY_EARLY: RarityWeights = { 1: 0, 2: 70, 3: 30, 4: 0, 5: 0 };
const LUCKY_FOURTH: RarityWeights = { 1: 0, 2: 0, 3: 65, 4: 28, 5: 7 };
const LUCKY_LAST: RarityWeights = { 1: 0, 2: 0, 3: 45, 4: 40, 5: 15 };

export const PACK_RULES: PackRules = {
  slots: [EARLY_SLOT, EARLY_SLOT, EARLY_SLOT, FOURTH_SLOT, LAST_SLOT],
  guarantees: [
    { minRarity: 3, withinPacks: 3 },
    { minRarity: 4, withinPacks: 15 },
    { minRarity: 5, withinPacks: 40 },
  ],
  lucky: { chance: 0.04, slots: [LUCKY_EARLY, LUCKY_EARLY, LUCKY_EARLY, LUCKY_FOURTH, LUCKY_LAST] },
};

export const PACK_SIZE = PACK_RULES.slots.length;

/** A free pack every 12 hours; up to 2 wait while the player is away. New players start with 2. */
export const PACK_TIMER_RULES: PackTimerRules = { intervalMs: 12 * HOUR, maxStored: 2 };

/**
 * Extra packs cost 10 treats. The herd earns up to 20 a day (care and
 * zoomies); daily goals, the show and friendship gifts pay on top of that.
 */
export const TREAT_RULES: TreatRules = { packPrice: 10, starting: 0, dailyCap: 20 };

/**
 * Up to 6 guinea pigs in the pen, each wanting a veggie or pets every 20–40
 * minutes. Someone gets the zoomies every 4–10 minutes while the herd is on
 * screen, and the first time the player looks in after that long.
 */
export const HERD_RULES: HerdRules = {
  size: 6,
  needIntervalMs: [20 * MINUTE, 40 * MINUTE],
  petsChance: 0.4,
  reward: { food: 3, pets: 2 },
  friendship: { perCare: 1, perZoomies: 2, levels: [3, 10, 25, 50], giftPerLevel: 5 },
  zoomies: { everyMs: [4 * MINUTE, 10 * MINUTE], lastsMs: 8000, reward: 4 },
};

/** Three goals a day, 5 treats each and 5 more for all three. */
export const GOAL_RULES: GoalRules = {
  perDay: 3,
  reward: 5,
  bonus: 5,
  pool: [
    { kind: 'feed', target: 3 },
    { kind: 'pet', target: 3 },
    { kind: 'zoomies', target: 1 },
    { kind: 'open', target: 2 },
    { kind: 'newCard', target: 1 },
    { kind: 'breed', target: 1 },
    { kind: 'show', target: 1 },
  ],
};

/**
 * A card in the day's class scores 50, out of it 15, plus 4 per rarity pip,
 * 5 per friendship level and up to 25 for luck. Rivals score 52–92, so a
 * well-loved guinea pig in class usually places, and a rare one often wins.
 */
export const SHOW_RULES: ShowRules = {
  rivals: 3,
  rivalScore: [52, 92],
  inClass: 50,
  outOfClass: 15,
  perPip: 4,
  perFriendshipLevel: 5,
  luck: 25,
  prizes: [12, 8, 5, 3],
};

/**
 * A baby is usually common, sometimes gold, holo or full art. Within the rolled rarity,
 * each trait (hair type, coat pattern) weighs 0.1 if no parent has it, 0.6 if
 * one does and 1.1 if both do, multiplied together. So a card with one
 * parent's hair type and the other's pattern is 36 times as likely as a card
 * that shares nothing with them.
 */
export const BREEDING_RULES: BreedingRules = {
  rarity: { 1: 50, 2: 35, 3: 11, 4: 3, 5: 1 },
  newTraitWeight: 0.1,
};

export interface GameRules {
  set: CardSet;
  pack: PackRules;
  timer: PackTimerRules;
  breeding: BreedingRules;
  treats: TreatRules;
  herd: HerdRules;
  goals: GoalRules;
  show: ShowRules;
}

export const GAME_RULES: GameRules = {
  set: PLACEHOLDER_SET,
  pack: PACK_RULES,
  timer: PACK_TIMER_RULES,
  breeding: BREEDING_RULES,
  treats: TREAT_RULES,
  herd: HERD_RULES,
  goals: GOAL_RULES,
  show: SHOW_RULES,
};
