import type { ItemCard, ItemKind, Rarity } from '@/features/cards/types';

import { itemIn, pigIn, pigsOf, type CardSet } from './card-set';
import { copiesOf, type Collection } from './collection';
import { pickOne, type Rng } from './random';

/*
 * The herd: the guinea pigs the player chooses to live in their pen. It's an
 * idle game. The herd earns coins on its own, more for rarer guinea pigs and
 * a comfier pen, and the coins wait in the pen to be collected. Guinea pigs
 * still ask for a veggie or pets now and then; giving them what they want is
 * optional, and makes them happy for a while, so they earn and grow faster.
 * A guinea pig that has grown enough can evolve into a rarer card.
 *
 * The pen is a row of areas, each with room for a few guinea pigs and items.
 * The first is open from the start; the rest open as the player finds more
 * different guinea pigs, so the herd grows with the collection. An area that
 * has the basics a real guinea pig needs (hay, water, food and a hideout)
 * gets more comfort from its items.
 *
 * Everything is saved as plain data and worked out from timestamps when the
 * screen looks, so nothing has to run in the background.
 */

const HOUR = 60 * 60 * 1000;

export type Veggie = 'carrot' | 'lettuce' | 'pepper';

export const VEGGIES: readonly Veggie[] = ['carrot', 'lettuce', 'pepper'];

export type Need = Veggie | 'pets';

export function isVeggie(need: Need): need is Veggie {
  return need !== 'pets';
}

export interface HerdPig {
  cardId: string;
  /** What it wants right now, or null while it's content. */
  need: Need | null;
  /** While content: when it next wants something. */
  needAt: number;
  /** Happy until this time: it earns and grows faster until then. */
  happyUntil: number;
  /** Growth toward evolving: time in the herd, with happy time counting extra. */
  grown: number;
}

/** Item card ids in the pen's decoration spots, null for an empty spot. */
export type Pen = readonly (string | null)[];

/** Coins the herd has earned and not yet collected, worked out up to `at`. */
export interface Earnings {
  waiting: number;
  at: number;
}

export interface HappyRules {
  /** Happy time for giving a guinea pig what it wants. */
  perNeedMs: number;
  /** Happy time for catching it popcorning. */
  perPopcornMs: number;
  /** Happy time never reaches further ahead than this. */
  maxMs: number;
  /** A happy guinea pig earns and grows this share faster: 0.5 is half as fast again. */
  boost: number;
}

export interface PopcornRules {
  /** Someone popcorns again after a random time in this range. */
  everyMs: readonly [number, number];
  /** How long a guinea pig popcorns before it's too late to catch. */
  lastsMs: number;
}

export interface EarningRules {
  /** Coins an hour each guinea pig earns, by its rarity. */
  perHour: Readonly<Record<Rarity, number>>;
  /** Comfort each item in the pen adds, by its rarity. */
  comfort: Readonly<Record<Rarity, number>>;
  /** An area with every pen basic gets its items' comfort multiplied by this. */
  basicsBonus: number;
  /** Each point of comfort adds this share to everything the herd earns. */
  perComfort: number;
  /** Coins wait to be collected up to this long's worth of earnings, then stop piling up. */
  storeMs: number;
}

export interface AreaRules {
  /** Guinea pigs that live in each area. */
  pigs: number;
  /** Decoration spots in each area. */
  spots: number;
  /**
   * How many different guinea pigs the player needs to have found for each
   * area to open, in order. The first is 0: open from the start.
   */
  openAt: readonly number[];
}

export interface HerdRules {
  areas: AreaRules;
  /** A content guinea pig wants something again after a random time in this range. */
  needIntervalMs: readonly [number, number];
  /** The chance a new need is pets rather than a veggie. */
  petsChance: number;
  happy: HappyRules;
  popcorn: PopcornRules;
  earning: EarningRules;
  /** Growth a guinea pig needs to evolve, by its rarity. Rarities left out can't evolve. */
  growMs: Readonly<Partial<Record<Rarity, number>>>;
}

function randomBetween([lo, hi]: readonly [number, number], rng: Rng): number {
  return lo + (hi - lo) * rng();
}

function nextNeedTime(rules: HerdRules, now: number, rng: Rng): number {
  return now + randomBetween(rules.needIntervalMs, rng);
}

function pickNeed(rules: HerdRules, rng: Rng): Need {
  return rng() < rules.petsChance ? 'pets' : pickOne(VEGGIES, rng);
}

// ─── Areas ──────────────────────────────────────────────────────────────────

/** How many different guinea pigs the player has found. */
export function pigsFound(collection: Collection, set: CardSet): number {
  return pigsOf(set).filter((card) => copiesOf(collection, card.id) > 0).length;
}

/** All the pen's areas, open or not. */
export function areaCount(rules: HerdRules): number {
  return rules.areas.openAt.length;
}

/** How many of the pen's areas are open: the first always, the rest by guinea pigs found. */
export function openAreas(collection: Collection, set: CardSet, rules: HerdRules): number {
  const found = pigsFound(collection, set);
  return Math.max(1, rules.areas.openAt.filter((needed) => found >= needed).length);
}

/** The most guinea pigs the herd can have: room in every open area. */
export function herdRoom(collection: Collection, set: CardSet, rules: HerdRules): number {
  return openAreas(collection, set, rules) * rules.areas.pigs;
}

/** Decoration spots the player can use: those in open areas. They come first in the pen. */
export function openSpots(collection: Collection, set: CardSet, rules: HerdRules): number {
  return openAreas(collection, set, rules) * rules.areas.spots;
}

/** The next area to open (counting from 0), and how many guinea pigs found opens it. Null when all are open. */
export function nextArea(collection: Collection, set: CardSet, rules: HerdRules): { area: number; needed: number } | null {
  const area = openAreas(collection, set, rules);
  return area < areaCount(rules) ? { area, needed: rules.areas.openAt[area] } : null;
}

/** The area a guinea pig lives in, from its place in the herd: the first few in the first area, and so on. */
export function areaOf(index: number, rules: HerdRules): number {
  return Math.floor(index / rules.areas.pigs);
}

/**
 * Adds guinea pigs that aren't in the pen yet, while there's room (`room`, from
 * `herdRoom`). Each one arrives wanting pets, to say hello.
 */
export function joinHerd(herd: readonly HerdPig[], cardIds: readonly string[], room: number, now: number): HerdPig[] {
  const next = [...herd];
  for (const cardId of cardIds) {
    if (next.length >= room) break;
    if (next.some((pig) => pig.cardId === cardId)) continue;
    next.push({ cardId, need: 'pets', needAt: now, happyUntil: 0, grown: 0 });
  }
  return next;
}

/**
 * Gives each content guinea pig whose time has come something to want. A
 * time further ahead than the longest interval means the clock went back, so
 * it restarts from now. Returns the same array when nothing changed.
 */
export function settleHerd(herd: readonly HerdPig[], rules: HerdRules, now: number, rng: Rng): readonly HerdPig[] {
  let changed = false;
  const next = herd.map((pig) => {
    if (pig.need !== null) return pig;
    if (pig.needAt - now > rules.needIntervalMs[1]) {
      changed = true;
      return { ...pig, needAt: nextNeedTime(rules, now, rng) };
    }
    if (now >= pig.needAt) {
      changed = true;
      return { ...pig, need: pickNeed(rules, rng) };
    }
    return pig;
  });
  return changed ? next : herd;
}

export function isHappy(pig: HerdPig, now: number): boolean {
  return pig.happyUntil > now;
}

/** Adds happy time, from now if it wasn't happy, never past the limit. */
function cheer(pig: HerdPig, ms: number, rules: HappyRules, now: number): HerdPig {
  const happyUntil = Math.min(Math.max(pig.happyUntil, now) + ms, now + rules.maxMs);
  return { ...pig, happyUntil };
}

export type MetNeed =
  | { kind: 'met'; herd: HerdPig[]; need: Need }
  /** It wanted something else: nothing changes. */
  | { kind: 'refused'; wanted: Need };

/**
 * Offers a guinea pig a veggie or pets. If that's what it wants, returns the
 * new herd with the need met, the guinea pig happier and its next need
 * scheduled. Returns null if it isn't in the herd or doesn't want anything.
 */
export function meetNeed(
  herd: readonly HerdPig[],
  cardId: string,
  given: Need,
  rules: HerdRules,
  now: number,
  rng: Rng,
): MetNeed | null {
  const pig = herd.find((p) => p.cardId === cardId);
  if (!pig?.need) return null;
  if (pig.need !== given) return { kind: 'refused', wanted: pig.need };
  const needAt = nextNeedTime(rules, now, rng);
  return {
    kind: 'met',
    herd: herd.map((p) => (p.cardId === cardId ? { ...cheer(p, rules.happy.perNeedMs, rules.happy, now), need: null, needAt } : p)),
    need: pig.need,
  };
}

/** The soonest a content guinea pig will want something, or null if none is content. */
export function nextNeedAt(herd: readonly HerdPig[]): number | null {
  const waits = herd.filter((pig) => pig.need === null).map((pig) => pig.needAt);
  return waits.length > 0 ? Math.min(...waits) : null;
}

export interface PopcornState {
  /** The guinea pig popcorning now, and until when it can be caught. */
  current: { cardId: string; until: number } | null;
  /** When the next one starts. */
  nextAt: number;
}

/** No popcorn yet; the first comes soon after the herd forms. */
export const NO_POPCORN: PopcornState = { current: null, nextAt: 0 };

/**
 * Starts popcorn when it's due (a random guinea pig hops about for
 * `lastsMs`) and ends it when time's up. A start time further ahead than the longest wait
 * means the clock went back, so it restarts from now. Returns the same object
 * when nothing changed.
 */
export function settlePopcorn(
  popcorn: PopcornState,
  herd: readonly HerdPig[],
  rules: HerdRules,
  now: number,
  rng: Rng,
): PopcornState {
  const { everyMs, lastsMs } = rules.popcorn;
  let next = popcorn;
  if (next.current && (now > next.current.until || next.current.until - now > lastsMs)) {
    next = { ...next, current: null };
  }
  if (next.nextAt - now > everyMs[1] + lastsMs) {
    next = { ...next, nextAt: now + randomBetween(everyMs, rng) };
  }
  if (!next.current && herd.length > 0 && now >= next.nextAt) {
    next = {
      current: { cardId: pickOne(herd, rng).cardId, until: now + lastsMs },
      nextAt: now + lastsMs + randomBetween(everyMs, rng),
    };
  }
  return next;
}

/**
 * Catches a popcorning guinea pig: it settles down, happier. Returns null if
 * it isn't popcorning now.
 */
export function catchPopcorn(
  popcorn: PopcornState,
  herd: readonly HerdPig[],
  cardId: string,
  rules: HerdRules,
  now: number,
): { popcorn: PopcornState; herd: HerdPig[] } | null {
  const current = popcorn.current;
  if (!current || current.cardId !== cardId || now > current.until) return null;
  return {
    popcorn: { ...popcorn, current: null },
    herd: herd.map((p) => (p.cardId === cardId ? cheer(p, rules.happy.perPopcornMs, rules.happy, now) : p)),
  };
}

/** The next time the herd changes on its own: a need, popcorn starting or ending. Null if never. */
export function nextHerdChangeAt(herd: readonly HerdPig[], popcorn: PopcornState): number | null {
  const times = [nextNeedAt(herd), popcorn.current ? popcorn.current.until : herd.length > 0 ? popcorn.nextAt : null];
  const set = times.filter((t): t is number => t !== null);
  return set.length > 0 ? Math.min(...set) : null;
}

// ─── The pen ────────────────────────────────────────────────────────────────

/** A spot for every area's items, open or not, all empty. */
export function emptyPen(rules: HerdRules): Pen {
  return Array.from({ length: areaCount(rules) * rules.areas.spots }, () => null);
}

/** A pen from an older save, with empty spots added for areas it didn't have. */
export function fitPen(pen: Pen, rules: HerdRules): Pen {
  return emptyPen(rules).map((empty, spot) => pen[spot] ?? empty);
}

/** How many spots hold this item. */
export function placedCopies(pen: Pen, cardId: string): number {
  return pen.filter((id) => id === cardId).length;
}

/** Copies of an item not already in the pen, counting the one in `spot` as free to move. */
export function freeCopies(pen: Pen, collection: Collection, cardId: string, spot?: number): number {
  const elsewhere = pen.filter((id, i) => id === cardId && i !== spot).length;
  return copiesOf(collection, cardId) - elsewhere;
}

/**
 * Puts an item in a spot (replacing what was there), or clears the spot with
 * null. Each copy of an item fills one spot. Returns null if the spot doesn't
 * exist or isn't open (only the first `open` are, from `openSpots`), the card
 * isn't an item, or there's no copy free.
 */
export function placeItem(
  pen: Pen,
  spot: number,
  cardId: string | null,
  set: CardSet,
  collection: Collection,
  open: number = pen.length,
): Pen | null {
  if (spot < 0 || spot >= Math.min(pen.length, open)) return null;
  if (cardId !== null && (!itemIn(set, cardId) || freeCopies(pen, collection, cardId, spot) < 1)) return null;
  return pen.map((id, i) => (i === spot ? cardId : id));
}

export function comfortOf(item: ItemCard, rules: HerdRules): number {
  return rules.earning.comfort[item.rarity];
}

// ─── Pen basics ─────────────────────────────────────────────────────────────

/** What a real guinea pig needs in its home. An area with all four is comfier. */
export type PenBasic = 'hay' | 'water' | 'food' | 'hideout';

export const PEN_BASICS: readonly PenBasic[] = ['hay', 'water', 'food', 'hideout'];

/** The basic each kind of item gives its area. Items not listed are extras: toys, beds and the like. */
const BASIC_OF: Readonly<Partial<Record<ItemKind, PenBasic>>> = {
  hay: 'hay',
  hayRack: 'hay',
  bottle: 'water',
  pellets: 'food',
  carrots: 'food',
  cucumber: 'food',
  peaflakes: 'food',
  dandelions: 'food',
  herbs: 'food',
  box: 'hideout',
  hideyHouse: 'hideout',
  tunnel: 'hideout',
  castle: 'hideout',
};

/** The pen basic an item counts as, or null for an extra. */
export function basicOf(item: ItemCard): PenBasic | null {
  return BASIC_OF[item.item] ?? null;
}

/** The items in one area's spots, empty spots left out. */
function itemsInArea(pen: Pen, area: number, set: CardSet, rules: HerdRules): ItemCard[] {
  const first = area * rules.areas.spots;
  return pen
    .slice(first, first + rules.areas.spots)
    .map((id) => (id ? itemIn(set, id) : undefined))
    .filter((item): item is ItemCard => item !== undefined);
}

/** The basics an area has, in PEN_BASICS order. */
export function areaBasics(pen: Pen, area: number, set: CardSet, rules: HerdRules): PenBasic[] {
  const has = new Set(itemsInArea(pen, area, set, rules).map(basicOf));
  return PEN_BASICS.filter((basic) => has.has(basic));
}

/** One area's comfort: what its items add, multiplied by `basicsBonus` if it has every basic. */
export function areaComfort(pen: Pen, area: number, set: CardSet, rules: HerdRules): number {
  let comfort = 0;
  for (const item of itemsInArea(pen, area, set, rules)) comfort += comfortOf(item, rules);
  const complete = areaBasics(pen, area, set, rules).length === PEN_BASICS.length;
  return complete ? comfort * rules.earning.basicsBonus : comfort;
}

/** The pen's comfort: every area's added up. */
export function penComfort(pen: Pen, set: CardSet, rules: HerdRules): number {
  let comfort = 0;
  for (let area = 0; area < areaCount(rules); area++) comfort += areaComfort(pen, area, set, rules);
  return comfort;
}

/** What comfort multiplies the herd's earnings by: 1.2 for 20% more. */
export function comfortMultiplier(pen: Pen, set: CardSet, rules: HerdRules): number {
  return 1 + penComfort(pen, set, rules) * rules.earning.perComfort;
}

// ─── Earning and growing ────────────────────────────────────────────────────

/** Coins an hour one guinea pig earns, before comfort and happiness. */
export function pigRate(cardId: string, set: CardSet, rules: HerdRules): number {
  const card = pigIn(set, cardId);
  return card ? rules.earning.perHour[card.rarity] : 0;
}

/** Coins an hour the herd earns right now, with comfort and whoever's happy. */
export function earningRate(herd: readonly HerdPig[], pen: Pen, set: CardSet, rules: HerdRules, now: number): number {
  let rate = 0;
  for (const pig of herd) rate += pigRate(pig.cardId, set, rules) * (isHappy(pig, now) ? 1 + rules.happy.boost : 1);
  return rate * comfortMultiplier(pen, set, rules);
}

/** The most coins that can wait to be collected: `storeMs` of earnings, not counting happiness. */
export function earningsCapacity(herd: readonly HerdPig[], pen: Pen, set: CardSet, rules: HerdRules): number {
  let rate = 0;
  for (const pig of herd) rate += pigRate(pig.cardId, set, rules);
  return (rate * comfortMultiplier(pen, set, rules) * rules.earning.storeMs) / HOUR;
}

/** Growth a guinea pig needs to evolve, or null if it can't. */
export function growthNeeded(cardId: string, set: CardSet, rules: HerdRules): number | null {
  const card = pigIn(set, cardId);
  return card ? (rules.growMs[card.rarity] ?? null) : null;
}

export function readyToEvolve(pig: HerdPig, set: CardSet, rules: HerdRules): boolean {
  const needed = growthNeeded(pig.cardId, set, rules);
  return needed !== null && pig.grown >= needed;
}

/**
 * How long until a guinea pig can evolve, if nothing changes: growing faster
 * while it's happy, then at the normal pace. 0 when it's ready; null if it
 * can't evolve.
 */
export function timeToEvolve(pig: HerdPig, set: CardSet, rules: HerdRules, now: number): number | null {
  const needed = growthNeeded(pig.cardId, set, rules);
  if (needed === null) return null;
  const left = needed - pig.grown;
  if (left <= 0) return 0;
  const fast = 1 + rules.happy.boost;
  const happyMs = Math.max(0, pig.happyUntil - now);
  return left <= happyMs * fast ? left / fast : happyMs + (left - happyMs * fast);
}

/**
 * Brings earnings and growth up to `now`. Each guinea pig earns and grows for
 * the time passed, with its happy part of it counting `boost` extra; comfort
 * multiplies what they earn; what's waiting stops at the capacity (but never
 * drops because of it). Call it before anything that changes the herd or the
 * pen. A time before the last one means the clock went back: nothing is
 * earned, and earning restarts from `now`.
 *
 * Works out the same however often it's called, so screens can show it live
 * without saving it.
 */
export function accrue(
  herd: readonly HerdPig[],
  earnings: Earnings,
  pen: Pen,
  set: CardSet,
  rules: HerdRules,
  now: number,
): { herd: readonly HerdPig[]; earnings: Earnings } {
  const dt = now - earnings.at;
  if (dt === 0) return { herd, earnings };
  if (dt < 0) return { herd, earnings: { ...earnings, at: now } };

  let earned = 0;
  const grown = herd.map((pig) => {
    const card = pigIn(set, pig.cardId);
    if (!card) return pig;
    const happyMs = Math.max(0, Math.min(pig.happyUntil - earnings.at, dt));
    const effective = dt + happyMs * rules.happy.boost;
    earned += (rules.earning.perHour[card.rarity] * effective) / HOUR;
    const needed = rules.growMs[card.rarity];
    if (needed === undefined || pig.grown >= needed) return pig;
    return { ...pig, grown: Math.min(needed, pig.grown + effective) };
  });
  earned *= comfortMultiplier(pen, set, rules);
  const cap = earningsCapacity(herd, pen, set, rules);
  const waiting = Math.min(earnings.waiting + earned, Math.max(earnings.waiting, cap));
  return { herd: grown, earnings: { waiting, at: now } };
}

/** Swaps an evolved guinea pig for the card it became, starting its growth over. */
export function evolveInHerd(herd: readonly HerdPig[], fromId: string, toId: string): HerdPig[] {
  // If the new card already lives in the pen, the old one stays, starting over.
  const keep = herd.some((pig) => pig.cardId === toId);
  return herd.map((pig) => (pig.cardId === fromId ? { ...pig, cardId: keep ? fromId : toId, grown: 0 } : pig));
}
