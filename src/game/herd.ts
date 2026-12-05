import { pickOne, type Rng } from './random';

/*
 * The herd: the guinea pigs that live in the player's pen. Every so often each
 * one wants a particular veggie or some pets; giving it what it wants earns
 * treats and friendship. Now and then one gets the zoomies, and catching it
 * earns a bonus.
 *
 * Everything is saved as plain data and settled from timestamps when the
 * screen looks, so nothing has to run in the background.
 */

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
  /** Friendship points, earned by caring for it. */
  friendship: number;
}

export interface FriendshipRules {
  /** Points for giving a guinea pig what it wants. */
  perCare: number;
  /** Points for catching it doing zoomies. */
  perZoomies: number;
  /** Points needed for each level, from level 1 up. */
  levels: readonly number[];
  /** Treats a guinea pig gives on reaching a level, times the level. */
  giftPerLevel: number;
}

export interface ZoomiesRules {
  /** Zoomies start again after a random time in this range. */
  everyMs: readonly [number, number];
  /** How long a guinea pig zooms before it's too late to catch. */
  lastsMs: number;
  /** Treats for catching it. */
  reward: number;
}

export interface HerdRules {
  /** The most guinea pigs in the pen at once. */
  size: number;
  /** A content guinea pig wants something again after a random time in this range. */
  needIntervalMs: readonly [number, number];
  /** The chance a new need is pets rather than a veggie. */
  petsChance: number;
  /** Treats for giving a guinea pig what it wants. */
  reward: Readonly<{ food: number; pets: number }>;
  friendship: FriendshipRules;
  zoomies: ZoomiesRules;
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

/**
 * Adds guinea pigs that aren't in the pen yet, while there's room. Each one
 * arrives wanting pets, to say hello.
 */
export function joinHerd(herd: readonly HerdPig[], cardIds: readonly string[], rules: HerdRules, now: number): HerdPig[] {
  const next = [...herd];
  for (const cardId of cardIds) {
    if (next.length >= rules.size) break;
    if (next.some((pig) => pig.cardId === cardId)) continue;
    next.push({ cardId, need: 'pets', needAt: now, friendship: 0 });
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

export type MetNeed =
  | { kind: 'met'; herd: HerdPig[]; need: Need }
  /** It wanted something else: nothing changes. */
  | { kind: 'refused'; wanted: Need };

/**
 * Offers a guinea pig a veggie or pets. If that's what it wants, returns the
 * new herd with the need met and the next one scheduled. Returns null if it
 * isn't in the herd or doesn't want anything.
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
    herd: herd.map((p) => (p.cardId === cardId ? { ...p, need: null, needAt } : p)),
    need: pig.need,
  };
}

/** The level a number of friendship points reaches: 0 until the first threshold. */
export function friendshipLevel(points: number, rules: FriendshipRules): number {
  return rules.levels.filter((needed) => points >= needed).length;
}

/**
 * Adds friendship points to a guinea pig. Returns the new herd and the level
 * it just reached, or null if it didn't level up (or isn't in the herd).
 */
export function befriend(
  herd: readonly HerdPig[],
  cardId: string,
  points: number,
  rules: FriendshipRules,
): { herd: HerdPig[]; levelUp: number | null } {
  let levelUp: number | null = null;
  const next = herd.map((pig) => {
    if (pig.cardId !== cardId) return pig;
    const before = friendshipLevel(pig.friendship, rules);
    const friendship = pig.friendship + points;
    const after = friendshipLevel(friendship, rules);
    if (after > before) levelUp = after;
    return { ...pig, friendship };
  });
  return { herd: next, levelUp };
}

/** The soonest a content guinea pig will want something, or null if none is content. */
export function nextNeedAt(herd: readonly HerdPig[]): number | null {
  const waits = herd.filter((pig) => pig.need === null).map((pig) => pig.needAt);
  return waits.length > 0 ? Math.min(...waits) : null;
}

export interface ZoomiesState {
  /** The guinea pig zooming now, and until when it can be caught. */
  current: { cardId: string; until: number } | null;
  /** When the next zoomies start. */
  nextAt: number;
}

/** No zoomies yet; the first ones come soon after the herd forms. */
export const NO_ZOOMIES: ZoomiesState = { current: null, nextAt: 0 };

/**
 * Starts zoomies when they're due (a random guinea pig, for `lastsMs`) and
 * ends them when time's up. A start time further ahead than the longest wait
 * means the clock went back, so it restarts from now. Returns the same object
 * when nothing changed.
 */
export function settleZoomies(
  zoomies: ZoomiesState,
  herd: readonly HerdPig[],
  rules: HerdRules,
  now: number,
  rng: Rng,
): ZoomiesState {
  const { everyMs, lastsMs } = rules.zoomies;
  let next = zoomies;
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

/** Catches a zooming guinea pig: the zoomies end. Returns null if it isn't zooming now. */
export function catchZoomies(zoomies: ZoomiesState, cardId: string, now: number): ZoomiesState | null {
  const current = zoomies.current;
  if (!current || current.cardId !== cardId || now > current.until) return null;
  return { ...zoomies, current: null };
}

/** The next time the herd changes on its own: a need, zoomies starting or ending. Null if never. */
export function nextHerdChangeAt(herd: readonly HerdPig[], zoomies: ZoomiesState): number | null {
  const times = [nextNeedAt(herd), zoomies.current ? zoomies.current.until : herd.length > 0 ? zoomies.nextAt : null];
  const set = times.filter((t): t is number => t !== null);
  return set.length > 0 ? Math.min(...set) : null;
}
