import type { CardDef, Rarity } from '@/features/cards/types';

import { canBreed, drawBaby } from './breeding';
import { addCards, copiesOf, newCardIds, progressInSet, removeCopies, spareCopies, type Collection } from './collection';
import { drawPack, NO_PACKS_YET, type PacksSince } from './draw-pack';
import { claimBonus, claimGoal, NO_GOALS, recordGoal, rollGoals, type DailyGoals, type GoalKind } from './goals';
import {
  befriend,
  catchZoomies as catchZoomiesIn,
  friendshipLevel,
  isVeggie,
  joinHerd,
  meetNeed,
  NO_ZOOMIES,
  settleHerd,
  settleZoomies,
  type HerdPig,
  type Need,
  type ZoomiesState,
} from './herd';
import { fullTimer, takePack, type PackTimer } from './pack-timer';
import type { Rng } from './random';
import type { GameRules } from './rules';
import { judge, placeAmong, prizeFor, remarkFor, showClass, showOfDay, type ShowResult } from './show';
import { dayKey, earn, NONE_TODAY, type TreatsToday } from './treats';

/** Everything saved on the device. Plain JSON, so it can be persisted as is. */
export interface GameState {
  collection: Collection;
  /** Free packs from the timer. */
  packTimer: PackTimer;
  packsSince: PacksSince;
  packsOpened: number;
  /** Treats to spend on extra packs. */
  treats: number;
  /** What the herd has earned today, for the daily cap. */
  treatsToday: TreatsToday;
  /** The guinea pigs in the pen, in the order they joined. */
  herd: readonly HerdPig[];
  zoomies: ZoomiesState;
  goals: DailyGoals;
  /** The most recent show the player entered, or null before the first. */
  lastShow: ShowResult | null;
  /** Places won at shows, per card: [firsts, seconds, thirds]. */
  rosettes: Readonly<Record<string, readonly [number, number, number]>>;
}

export interface OpenedPack {
  /** In reveal order. */
  cards: CardDef[];
  /** Ids of the cards in this pack the player didn't own before it. */
  newCardIds: string[];
  /** The minimum rarity a guarantee forced onto the last card, or null if none fired. */
  guaranteed: Rarity | null;
  /** It drew from the lucky odds. */
  lucky: boolean;
  /** A free pack from the timer, or one bought with treats. */
  paidWith: 'free' | 'treats';
}

export function newGame(rules: GameRules, now: number): GameState {
  return {
    collection: {},
    packTimer: fullTimer(rules.timer, now),
    packsSince: NO_PACKS_YET,
    packsOpened: 0,
    treats: rules.treats.starting,
    treatsToday: NONE_TODAY,
    herd: [],
    zoomies: NO_ZOOMIES,
    goals: NO_GOALS,
    lastShow: null,
    rosettes: {},
  };
}

/** Which goals make sense for this player right now. */
function canDo(state: GameState, rules: GameRules): (kind: GoalKind) => boolean {
  return (kind) => {
    switch (kind) {
      case 'feed':
      case 'pet':
      case 'zoomies':
        return state.herd.length > 0;
      case 'breed':
        return spareCopies(state.collection) >= 2;
      case 'show':
        return Object.keys(state.collection).length > 0;
      case 'newCard': {
        const { owned, total } = progressInSet(state.collection, rules.set);
        return owned < total;
      }
      case 'open':
        return true;
    }
  };
}

/** Today's goals with some progress counted, rolling a new day's goals first if needed. */
function progress(
  state: GameState,
  rules: GameRules,
  events: readonly [GoalKind, number][],
  now: number,
  rng: Rng,
): DailyGoals {
  let goals = rollGoals(state.goals, rules.goals, now, canDo(state, rules), rng);
  for (const [kind, amount] of events) goals = recordGoal(goals, kind, amount, now);
  return goals;
}

/**
 * Opens a pack: a free one from the timer if one is ready, otherwise one
 * bought with treats. New guinea pigs join the herd while there's room.
 * Returns null, changing nothing, if there's no free pack and too few treats.
 */
export function openPack(
  state: GameState,
  rules: GameRules,
  now: number,
  rng: Rng,
): { state: GameState; pack: OpenedPack } | null {
  const freeTimer = takePack(state.packTimer, rules.timer, now);
  const paidWith = freeTimer ? 'free' : 'treats';
  if (!freeTimer && state.treats < rules.treats.packPrice) return null;

  const draw = drawPack(rules.set, rules.pack, state.packsSince, rng);
  const fresh = newCardIds(state.collection, draw.cards);
  const opened: GameState = {
    ...state,
    collection: addCards(state.collection, draw.cards),
    packTimer: freeTimer ?? state.packTimer,
    packsSince: draw.packsSince,
    packsOpened: state.packsOpened + 1,
    treats: freeTimer ? state.treats : state.treats - rules.treats.packPrice,
    herd: joinHerd(state.herd, fresh, rules.herd, now),
  };
  return {
    state: {
      ...opened,
      goals: progress(
        opened,
        rules,
        [
          ['open', 1],
          ['newCard', fresh.length],
        ],
        now,
        rng,
      ),
    },
    pack: { cards: draw.cards, newCardIds: fresh, guaranteed: draw.guaranteed, lucky: draw.lucky, paidWith },
  };
}

export interface Baby {
  card: CardDef;
  /** The player didn't own this card before. */
  isNew: boolean;
}

/**
 * Pairs two cards, using up one spare copy of each, and adds the baby to the
 * collection (and to the herd, if it's new and there's room). Returns null,
 * changing nothing, if either id isn't in the set or the player lacks the spares.
 */
export function breed(
  state: GameState,
  rules: GameRules,
  parentIds: readonly [string, string],
  now: number,
  rng: Rng,
): { state: GameState; baby: Baby } | null {
  const [a, b] = parentIds.map((id) => rules.set.cards.find((card) => card.id === id));
  if (!a || !b || !canBreed(state.collection, a.id, b.id)) return null;

  const card = drawBaby(rules.set, rules.breeding, a, b, rng);
  const isNew = copiesOf(state.collection, card.id) === 0;
  const goals = progress(
    state,
    rules,
    [
      ['breed', 1],
      ['newCard', isNew ? 1 : 0],
    ],
    now,
    rng,
  );
  return {
    state: {
      ...state,
      collection: addCards(removeCopies(state.collection, parentIds), [card]),
      herd: isNew ? joinHerd(state.herd, [card.id], rules.herd, now) : state.herd,
      goals,
    },
    baby: { card, isNew },
  };
}

/** What a guinea pig gave back for being cared for. */
export interface Thanks {
  /** Treats earned: 0 once today's cap is reached. */
  treats: number;
  /** The friendship level it just reached, or null. */
  levelUp: number | null;
  /** Treats it gave as a gift for reaching that level (not counted against the cap). */
  gift: number;
}

/** A herd treat payout: capped earnings plus friendship, with any level-up gift. */
function reward(
  state: GameState,
  rules: GameRules,
  herd: readonly HerdPig[],
  cardId: string,
  treats: number,
  friendship: number,
  now: number,
): { state: GameState; thanks: Thanks } {
  const { earned, today } = earn(state.treatsToday, rules.treats, treats, now);
  const befriended = befriend(herd, cardId, friendship, rules.herd.friendship);
  const gift = befriended.levelUp ? befriended.levelUp * rules.herd.friendship.giftPerLevel : 0;
  return {
    state: { ...state, herd: befriended.herd, treats: state.treats + earned + gift, treatsToday: today },
    thanks: { treats: earned, levelUp: befriended.levelUp, gift },
  };
}

export type Care =
  | ({ kind: 'met'; need: Need } & Thanks)
  /** It wanted something else; nothing changed. */
  | { kind: 'refused'; wanted: Need };

/**
 * Offers a guinea pig in the herd a veggie or pets. If it's what it wanted,
 * earns its reward (as far as today's cap allows) and friendship. Returns
 * null, changing nothing, if it doesn't want anything.
 */
export function careFor(
  state: GameState,
  rules: GameRules,
  cardId: string,
  given: Need,
  now: number,
  rng: Rng,
): { state: GameState; care: Care } | null {
  const met = meetNeed(state.herd, cardId, given, rules.herd, now, rng);
  if (!met) return null;
  if (met.kind === 'refused') return { state, care: met };
  const amount = isVeggie(met.need) ? rules.herd.reward.food : rules.herd.reward.pets;
  const paid = reward(state, rules, met.herd, cardId, amount, rules.herd.friendship.perCare, now);
  const goals = progress(paid.state, rules, [[isVeggie(met.need) ? 'feed' : 'pet', 1]], now, rng);
  return { state: { ...paid.state, goals }, care: { kind: 'met', need: met.need, ...paid.thanks } };
}

/** Catches a guinea pig doing zoomies. Returns null, changing nothing, if it isn't zooming now. */
export function catchZoomies(
  state: GameState,
  rules: GameRules,
  cardId: string,
  now: number,
  rng: Rng,
): { state: GameState; thanks: Thanks } | null {
  const zoomies = catchZoomiesIn(state.zoomies, cardId, now);
  if (!zoomies) return null;
  const { zoomies: z } = rules.herd;
  const paid = reward({ ...state, zoomies }, rules, state.herd, cardId, z.reward, rules.herd.friendship.perZoomies, now);
  const goals = progress(paid.state, rules, [['zoomies', 1]], now, rng);
  return { state: { ...paid.state, goals }, thanks: paid.thanks };
}

/**
 * Brings the state up to `now`: guinea pigs whose time has come want
 * something, and a new day gets new goals. With `pen`, zoomies start and end
 * too; only the herd screen asks for that, so zoomies aren't missed while the
 * pen is out of sight. Returns the same state when nothing changed.
 */
export function settle(state: GameState, rules: GameRules, now: number, rng: Rng, pen = false): GameState {
  const herd = settleHerd(state.herd, rules.herd, now, rng);
  const zoomies = pen ? settleZoomies(state.zoomies, herd, rules.herd, now, rng) : state.zoomies;
  const goals = rollGoals(state.goals, rules.goals, now, canDo(state, rules), rng);
  if (herd === state.herd && zoomies === state.zoomies && goals === state.goals) return state;
  return { ...state, herd, zoomies, goals };
}

/** Claims a finished goal's treats, or the bonus for all of them with `kind` 'bonus'. Null if not ready. */
export function claim(state: GameState, rules: GameRules, kind: GoalKind | 'bonus', now: number): { state: GameState; treats: number } | null {
  const claimed = kind === 'bonus' ? claimBonus(state.goals, rules.goals, now) : claimGoal(state.goals, rules.goals, kind, now);
  if (!claimed) return null;
  return { state: { ...state, goals: claimed.goals, treats: state.treats + claimed.treats }, treats: claimed.treats };
}

/** Whether the player has already entered today's show. */
export function enteredShowToday(state: GameState, now: number): boolean {
  return state.lastShow?.day === dayKey(now);
}

/**
 * Enters one of the player's cards in today's show and judges it. Friendship
 * counts if that guinea pig lives in the herd. Returns null, changing nothing,
 * if they don't own it or already entered today.
 */
export function enterShow(
  state: GameState,
  rules: GameRules,
  cardId: string,
  now: number,
  rng: Rng,
): { state: GameState; result: ShowResult } | null {
  const card = rules.set.cards.find((c) => c.id === cardId);
  if (!card || copiesOf(state.collection, cardId) === 0 || enteredShowToday(state, now)) return null;

  const day = dayKey(now);
  const today = showOfDay(day, rules.set, rules.show);
  const cls = showClass(today.classId);
  if (!cls) return null;
  const pig = state.herd.find((p) => p.cardId === cardId);
  const level = pig ? friendshipLevel(pig.friendship, rules.herd.friendship) : 0;
  const score = judge(card, level, cls, rules.show, rng);
  const place = placeAmong(score.total, today.rivals);
  const treats = prizeFor(place, rules.show);
  const result: ShowResult = {
    day,
    classId: cls.id,
    cardId,
    score,
    place,
    rivals: today.rivals,
    treats,
    remark: remarkFor(card, score, cls, rng),
  };

  const won = state.rosettes[cardId] ?? [0, 0, 0];
  const rosettes =
    place <= 3
      ? { ...state.rosettes, [cardId]: won.map((n, i) => (i === place - 1 ? n + 1 : n)) as [number, number, number] }
      : state.rosettes;
  return {
    state: {
      ...state,
      treats: state.treats + treats,
      lastShow: result,
      rosettes,
      goals: progress(state, rules, [['show', 1]], now, rng),
    },
    result,
  };
}

/** A save from version 1: free packs on a timer, four rarities, no herd. */
export interface SavedVersion1 {
  collection?: Collection;
  packTimer?: PackTimer;
  packsSince?: Partial<PacksSince>;
  packsOpened?: number;
}

/** A save from version 2: treats and a herd, no timer, needs were just 'food' or 'pets'. */
export interface SavedVersion2 extends SavedVersion1 {
  treats?: number;
  treatsToday?: TreatsToday;
  herd?: readonly { cardId: string; need: 'food' | 'pets' | null; needAt: number }[];
}

/**
 * Upgrades a version 1 or 2 save to the current shape. A version 1 save keeps
 * its timer, and the player's first guinea pigs (in set order) form the herd.
 * A version 2 save keeps its treats and herd and gets a full timer.
 */
export function fromOldSave(saved: SavedVersion2, rules: GameRules, now: number): GameState {
  const collection = saved.collection ?? {};
  const owned = rules.set.cards.filter((card) => copiesOf(collection, card.id) > 0).map((card) => card.id);
  const herd: HerdPig[] = saved.herd
    ? saved.herd.map((pig) => ({ ...pig, need: pig.need === 'food' ? 'carrot' : pig.need, friendship: 0 }))
    : joinHerd([], owned, rules.herd, now);
  return {
    ...newGame(rules, now),
    collection,
    packTimer: saved.packTimer ?? fullTimer(rules.timer, now),
    packsSince: { ...NO_PACKS_YET, ...saved.packsSince },
    packsOpened: saved.packsOpened ?? 0,
    treats: saved.treats ?? rules.treats.starting,
    treatsToday: saved.treatsToday ?? NONE_TODAY,
    herd,
  };
}
