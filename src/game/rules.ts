import type { BreedingRules } from './breeding';
import type { CardSet } from './card-set';
import type { CoinRules } from './coins';
import type { CombineRules } from './combine';
import type { PackRules, RarityWeights } from './draw-pack';
import type { GoalRules } from './goals';
import type { HerdRules } from './herd';
import type { PackTimerRules } from './pack-timer';
import { MEET_THE_HERD } from './sets/meet-the-herd';

/*
 * Every tunable number in the game, in one place.
 *
 * PLACEHOLDERS until play-testing: the set and the pen's areas are decided,
 * the other numbers are first guesses (docs/game-design-brief.md, section 4)
 * and can change freely.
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

/** Extra packs cost 10 coins, earned by the herd and daily goals. */
export const COIN_RULES: CoinRules = { packPrice: 10, starting: 0 };

/**
 * The herd earns on its own: per guinea pig an hour, 0.15 coins for a
 * common up to 0.6 for a full art. Each point of comfort in the pen adds 4%
 * (an item adds 1, 2, 4, 7 or 10 comfort by rarity, and an area with every
 * basic, hay, water, food and a hideout, counts its items' comfort twice).
 * Coins wait in the pen for up to 8 hours' worth, so six commons in a bare
 * pen fill it with about 7 coins, and a rare herd in a comfy pen with over 20.
 *
 * The pen has 3 areas, each with room for 6 guinea pigs and 6 items. The
 * first is open from the start, the second once the player has found 25
 * different guinea pigs and the third at 50, of the set's 80: in a
 * simulation, around the second and fifth day at 4 packs a day. Players
 * find guinea pigs faster than the pen opens, so choosing who lives in the
 * herd matters.
 *
 * Each guinea pig wants a veggie or pets
 * every 20–40 minutes; giving it makes it happy for 2 more hours (3 for
 * catching it popcorning, 8 at most), and happy guinea pigs earn and grow
 * half as fast again. Someone popcorns every 4–10 minutes while the herd is
 * on screen.
 *
 * Evolving takes a day in the herd for a common, two for ●●○○○, four for
 * gold and a week for holo (a third less if it's kept happy).
 */
export const HERD_RULES: HerdRules = {
  areas: { pigs: 6, spots: 6, openAt: [0, 25, 50] },
  needIntervalMs: [20 * MINUTE, 40 * MINUTE],
  petsChance: 0.4,
  happy: { perNeedMs: 2 * HOUR, perPopcornMs: 3 * HOUR, maxMs: 8 * HOUR, boost: 0.5 },
  popcorn: { everyMs: [4 * MINUTE, 10 * MINUTE], lastsMs: 8000 },
  earning: {
    perHour: { 1: 0.15, 2: 0.2, 3: 0.3, 4: 0.4, 5: 0.6 },
    comfort: { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10 },
    basicsBonus: 2,
    perComfort: 0.04,
    storeMs: 8 * HOUR,
  },
  growMs: { 1: 24 * HOUR, 2: 48 * HOUR, 3: 96 * HOUR, 4: 168 * HOUR },
};

/** Three goals a day, 5 coins each and 5 more for all three. */
export const GOAL_RULES: GoalRules = {
  perDay: 3,
  reward: 5,
  bonus: 5,
  pool: [
    { kind: 'feed', target: 3 },
    { kind: 'pet', target: 3 },
    { kind: 'popcorn', target: 1 },
    { kind: 'collect', target: 2 },
    { kind: 'open', target: 2 },
    { kind: 'newCard', target: 1 },
    { kind: 'breed', target: 1 },
  ],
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

/** Three spare items of one rarity combine into a random item one rarity up. */
export const COMBINE_RULES: CombineRules = { copies: 3 };

export interface GameRules {
  set: CardSet;
  pack: PackRules;
  timer: PackTimerRules;
  breeding: BreedingRules;
  coins: CoinRules;
  combine: CombineRules;
  herd: HerdRules;
  goals: GoalRules;
}

export const GAME_RULES: GameRules = {
  set: MEET_THE_HERD,
  pack: PACK_RULES,
  timer: PACK_TIMER_RULES,
  breeding: BREEDING_RULES,
  coins: COIN_RULES,
  combine: COMBINE_RULES,
  herd: HERD_RULES,
  goals: GOAL_RULES,
};
