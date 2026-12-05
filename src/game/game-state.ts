import { isPig, type CardDef, type PigCard, type Rarity } from '@/features/cards/types';

import { canBreed, drawBaby, pigSpares } from './breeding';
import { pigIn, pigsOf } from './card-set';
import { addCards, copiesOf, newCardIds, progressInSet, removeCopies, type Collection } from './collection';
import { drawPack, NO_PACKS_YET, type PacksSince } from './draw-pack';
import { drawEvolution } from './evolve';
import { claimBonus, claimGoal, NO_GOALS, recordGoal, rollGoals, type DailyGoals, type GoalKind } from './goals';
import {
  accrue,
  catchZoomies as catchZoomiesIn,
  emptyPen,
  evolveInHerd,
  fitPen,
  herdRoom,
  isHappy,
  isVeggie,
  joinHerd,
  meetNeed,
  NO_ZOOMIES,
  openSpots,
  placeItem,
  readyToEvolve,
  settleHerd,
  settleZoomies,
  type Earnings,
  type HerdPig,
  type Need,
  type Pen,
  type ZoomiesState,
} from './herd';
import { fullTimer, takePack, type PackTimer } from './pack-timer';
import type { Rng } from './random';
import type { GameRules } from './rules';
import { judge, placeAmong, prizeFor, remarkFor, showClass, showOfDay, type ShowResult } from './show';
import { dayKey } from './treats';

/** Everything saved on the device. Plain JSON, so it can be persisted as is. */
export interface GameState {
  collection: Collection;
  /** Free packs from the timer. */
  packTimer: PackTimer;
  packsSince: PacksSince;
  packsOpened: number;
  /** Treats to spend on extra packs. */
  treats: number;
  /** The guinea pigs in the pen, in the order they joined. */
  herd: readonly HerdPig[];
  /** Items in the pen's decoration spots. */
  pen: Pen;
  /** What the herd has earned and the player hasn't collected yet. */
  earnings: Earnings;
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
    herd: [],
    pen: emptyPen(rules.herd),
    earnings: { waiting: 0, at: now },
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
      case 'collect':
        return state.herd.length > 0;
      case 'breed':
        return pigSpares(state.collection, rules.set) >= 2;
      case 'show':
        return pigsOf(rules.set).some((card) => copiesOf(state.collection, card.id) > 0);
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

/** The herd's earnings and growth brought up to now. Do this before changing the herd or the pen. */
export function accrued(state: GameState, rules: GameRules, now: number): GameState {
  const next = accrue(state.herd, state.earnings, state.pen, rules.set, rules.herd, now);
  if (next.herd === state.herd && next.earnings === state.earnings) return state;
  return { ...state, herd: next.herd, earnings: next.earnings };
}

/** Ids of the guinea pigs among some cards, each once. */
function pigIds(cardIds: readonly string[], rules: GameRules): string[] {
  return cardIds.filter((id) => pigIn(rules.set, id) !== undefined);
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

  const before = accrued(state, rules, now);
  const draw = drawPack(rules.set, rules.pack, before.packsSince, rng);
  const fresh = newCardIds(before.collection, draw.cards);
  const collection = addCards(before.collection, draw.cards);
  const opened: GameState = {
    ...before,
    collection,
    packTimer: freeTimer ?? before.packTimer,
    packsSince: draw.packsSince,
    packsOpened: before.packsOpened + 1,
    treats: freeTimer ? before.treats : before.treats - rules.treats.packPrice,
    // Finding new guinea pigs can open another area, with room for them.
    herd: joinHerd(before.herd, pigIds(fresh, rules), herdRoom(collection, rules.set, rules.herd), now),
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

/** A card the player just got from breeding or evolving. */
export interface NewArrival {
  card: PigCard;
  /** The player didn't own this card before. */
  isNew: boolean;
}

export type Baby = NewArrival;

/**
 * Pairs two guinea pigs, using up one spare copy of each, and adds the baby
 * to the collection (and to the herd, if it's new and there's room). Returns
 * null, changing nothing, if either isn't a guinea pig in the set or the
 * player lacks the spares.
 */
export function breed(
  state: GameState,
  rules: GameRules,
  parentIds: readonly [string, string],
  now: number,
  rng: Rng,
): { state: GameState; baby: Baby } | null {
  const a = pigIn(rules.set, parentIds[0]);
  const b = pigIn(rules.set, parentIds[1]);
  if (!a || !b || !canBreed(state.collection, a.id, b.id)) return null;

  const before = accrued(state, rules, now);
  const card = drawBaby(rules.set, rules.breeding, a, b, rng);
  const isNew = copiesOf(before.collection, card.id) === 0;
  const goals = progress(
    before,
    rules,
    [
      ['breed', 1],
      ['newCard', isNew ? 1 : 0],
    ],
    now,
    rng,
  );
  const collection = addCards(removeCopies(before.collection, parentIds), [card]);
  return {
    state: {
      ...before,
      collection,
      herd: isNew ? joinHerd(before.herd, [card.id], herdRoom(collection, rules.set, rules.herd), now) : before.herd,
      goals,
    },
    baby: { card, isNew },
  };
}

export type Care =
  | { kind: 'met'; need: Need }
  /** It wanted something else; nothing changed. */
  | { kind: 'refused'; wanted: Need };

/**
 * Offers a guinea pig in the herd a veggie or pets. If it's what it wanted,
 * it's happy for longer. Returns null, changing nothing, if it doesn't want
 * anything.
 */
export function careFor(
  state: GameState,
  rules: GameRules,
  cardId: string,
  given: Need,
  now: number,
  rng: Rng,
): { state: GameState; care: Care } | null {
  const before = accrued(state, rules, now);
  const met = meetNeed(before.herd, cardId, given, rules.herd, now, rng);
  if (!met) return null;
  if (met.kind === 'refused') return { state, care: met };
  const cared = { ...before, herd: met.herd };
  const goals = progress(cared, rules, [[isVeggie(met.need) ? 'feed' : 'pet', 1]], now, rng);
  return { state: { ...cared, goals }, care: { kind: 'met', need: met.need } };
}

/** Catches a guinea pig doing zoomies: it's happy for longer. Null, changing nothing, if it isn't zooming now. */
export function catchZoomies(state: GameState, rules: GameRules, cardId: string, now: number, rng: Rng): { state: GameState } | null {
  const before = accrued(state, rules, now);
  const caught = catchZoomiesIn(before.zoomies, before.herd, cardId, rules.herd, now);
  if (!caught) return null;
  const next = { ...before, zoomies: caught.zoomies, herd: caught.herd };
  return { state: { ...next, goals: progress(next, rules, [['zoomies', 1]], now, rng) } };
}

/**
 * Collects the whole treats the herd has earned (a fraction waits for next
 * time). Returns null, changing nothing, if there isn't a whole treat yet.
 */
export function collect(state: GameState, rules: GameRules, now: number, rng: Rng): { state: GameState; treats: number } | null {
  const before = accrued(state, rules, now);
  const treats = Math.floor(before.earnings.waiting);
  if (treats < 1) return null;
  const next = {
    ...before,
    treats: before.treats + treats,
    earnings: { ...before.earnings, waiting: before.earnings.waiting - treats },
  };
  return { state: { ...next, goals: progress(next, rules, [['collect', 1]], now, rng) }, treats };
}

/**
 * Moves one of the player's guinea pigs into the herd, if there's room and
 * it isn't there already. Null, changing nothing, otherwise.
 */
export function addToHerd(state: GameState, rules: GameRules, cardId: string, now: number): { state: GameState } | null {
  if (!pigIn(rules.set, cardId) || copiesOf(state.collection, cardId) === 0) return null;
  const room = herdRoom(state.collection, rules.set, rules.herd);
  if (state.herd.length >= room || state.herd.some((pig) => pig.cardId === cardId)) return null;
  const before = accrued(state, rules, now);
  return { state: { ...before, herd: joinHerd(before.herd, [cardId], room, now) } };
}

/** Takes a guinea pig out of the herd. Its growth is lost. Null if it isn't in the herd. */
export function removeFromHerd(state: GameState, rules: GameRules, cardId: string, now: number): { state: GameState } | null {
  if (!state.herd.some((pig) => pig.cardId === cardId)) return null;
  const before = accrued(state, rules, now);
  const zoomies = before.zoomies.current?.cardId === cardId ? { ...before.zoomies, current: null } : before.zoomies;
  return { state: { ...before, herd: before.herd.filter((pig) => pig.cardId !== cardId), zoomies } };
}

/**
 * Puts an item card in one of the pen's spots, or clears it with null. Null,
 * changing nothing, if the spot doesn't exist, its area isn't open yet, or no
 * copy of the item is free.
 */
export function decorate(
  state: GameState,
  rules: GameRules,
  spot: number,
  cardId: string | null,
  now: number,
): { state: GameState } | null {
  const open = openSpots(state.collection, rules.set, rules.herd);
  const pen = placeItem(state.pen, spot, cardId, rules.set, state.collection, open);
  if (!pen) return null;
  const before = accrued(state, rules, now);
  return { state: { ...before, pen } };
}

export interface Evolved extends NewArrival {
  from: PigCard;
}

/**
 * Evolves a guinea pig in the herd that has grown enough: the player gets a
 * rarer card that takes after it, and keeps the original. The new card takes
 * its place in the herd and starts growing from nothing. Returns null,
 * changing nothing, if it isn't in the herd, isn't ready, or is already as
 * rare as the set goes.
 */
export function evolve(
  state: GameState,
  rules: GameRules,
  cardId: string,
  now: number,
  rng: Rng,
): { state: GameState; evolved: Evolved } | null {
  const from = pigIn(rules.set, cardId);
  const before = accrued(state, rules, now);
  const pig = before.herd.find((p) => p.cardId === cardId);
  if (!from || !pig || !readyToEvolve(pig, rules.set, rules.herd)) return null;
  const inHerd = before.herd.map((p) => p.cardId);
  const card = drawEvolution(rules.set, from, rules.breeding, inHerd, rng);
  if (!card) return null;

  const isNew = copiesOf(before.collection, card.id) === 0;
  const next: GameState = {
    ...before,
    collection: addCards(before.collection, [card]),
    herd: evolveInHerd(before.herd, cardId, card.id),
  };
  return {
    state: { ...next, goals: progress(next, rules, [['newCard', isNew ? 1 : 0]], now, rng) },
    evolved: { from, card, isNew },
  };
}

/**
 * Brings the state up to `now`: guinea pigs whose time has come want
 * something, and a new day gets new goals. With `pen`, zoomies start and end
 * too; only the herd screen asks for that, so zoomies aren't missed while the
 * pen is out of sight. Earnings and growth are left to `accrued`, which every
 * change calls first, so this doesn't save a new state every few seconds.
 * Returns the same state when nothing changed.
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
 * Enters one of the player's guinea pigs in today's show and judges it. It
 * gets a bonus if it lives in the herd and is happy. Returns null, changing
 * nothing, if they don't own it, it's an item, or they already entered today.
 */
export function enterShow(
  state: GameState,
  rules: GameRules,
  cardId: string,
  now: number,
  rng: Rng,
): { state: GameState; result: ShowResult } | null {
  const card = pigIn(rules.set, cardId);
  if (!card || copiesOf(state.collection, cardId) === 0 || enteredShowToday(state, now)) return null;

  const day = dayKey(now);
  const today = showOfDay(day, rules.set, rules.show);
  const cls = showClass(today.classId);
  if (!cls) return null;
  const pig = state.herd.find((p) => p.cardId === cardId);
  const score = judge(card, pig ? isHappy(pig, now) : false, cls, rules.show, rng);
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

/** Testing aid: the herd earns and grows as if `ms` had passed (everyone counts as content). */
export function fastForward(state: GameState, rules: GameRules, ms: number, now: number): GameState {
  const before = accrued(state, rules, now);
  const ahead = accrue(before.herd, { ...before.earnings, at: now - ms }, before.pen, rules.set, rules.herd, now);
  return { ...before, herd: ahead.herd, earnings: ahead.earnings };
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
  herd?: readonly { cardId: string; need: string | null; needAt: number }[];
}

/** A save from version 3: herd care paid treats up to a daily cap, guinea pigs had friendship. */
export interface SavedVersion3 extends SavedVersion2 {
  zoomies?: ZoomiesState;
  goals?: DailyGoals;
  lastShow?: (Omit<ShowResult, 'score'> & { score: Omit<ShowResult['score'], 'carePoints'> & { friendshipPoints?: number } }) | null;
  rosettes?: GameState['rosettes'];
}

const NEEDS: readonly string[] = ['carrot', 'lettuce', 'pepper', 'pets'];

/**
 * Upgrades a version 1, 2 or 3 save to the current shape. Cards, packs and
 * treats carry over. A version 1 save's first guinea pigs (in set order) form
 * the herd; later saves keep their herd, with growth starting now. A version
 * 2 save gets a full free-pack timer. The pen starts empty.
 */
export function fromOldSave(saved: SavedVersion3, rules: GameRules, now: number): GameState {
  const collection = saved.collection ?? {};
  const owned = rules.set.cards
    .filter((card) => isPig(card) && copiesOf(collection, card.id) > 0)
    .map((card) => card.id);
  const room = herdRoom(collection, rules.set, rules.herd);
  const herd: HerdPig[] = saved.herd
    ? saved.herd
        .filter((pig) => pigIn(rules.set, pig.cardId))
        .slice(0, room)
        .map((pig) => ({
          cardId: pig.cardId,
          need: pig.need === 'food' ? 'carrot' : NEEDS.includes(pig.need ?? '') ? (pig.need as Need) : null,
          needAt: pig.needAt,
          happyUntil: 0,
          grown: 0,
        }))
    : joinHerd([], owned, room, now);
  const lastShow = saved.lastShow
    ? { ...saved.lastShow, score: { ...saved.lastShow.score, carePoints: saved.lastShow.score.friendshipPoints ?? 0 } }
    : null;
  return {
    ...newGame(rules, now),
    collection,
    packTimer: saved.packTimer ?? fullTimer(rules.timer, now),
    packsSince: { ...NO_PACKS_YET, ...saved.packsSince },
    packsOpened: saved.packsOpened ?? 0,
    treats: saved.treats ?? rules.treats.starting,
    herd,
    zoomies: saved.zoomies ?? NO_ZOOMIES,
    goals: saved.goals ?? NO_GOALS,
    lastShow,
    rosettes: saved.rosettes ?? {},
  };
}

/**
 * Upgrades a version 4 save (a pen of one area) to the current shape: the
 * pen gets empty spots for the areas it didn't have. Everything else carries
 * over as it was.
 */
export function fromVersion4Save(saved: GameState, rules: GameRules): GameState {
  return { ...saved, pen: fitPen(saved.pen ?? [], rules.herd) };
}

/** The version of the saved game's shape. Raise it, and handle the old one below, whenever GameState changes. */
export const SAVE_VERSION = 5;

/** Brings a save of any earlier version up to the current shape. */
export function migrateSave(saved: unknown, version: number, rules: GameRules, now: number): GameState {
  if (version < 4) return fromOldSave((saved ?? {}) as SavedVersion3, rules, now);
  if (version < 5) return fromVersion4Save(saved as GameState, rules);
  return saved as GameState;
}
