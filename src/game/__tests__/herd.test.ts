import {
  accrue,
  areaBasics,
  areaComfort,
  areaCount,
  areaOf,
  basicOf,
  catchPopcorn,
  comfortMultiplier,
  earningRate,
  earningsCapacity,
  emptyPen,
  evolveInHerd,
  fitPen,
  freeCopies,
  herdRoom,
  joinHerd,
  meetNeed,
  nextHerdChangeAt,
  nextArea,
  nextNeedAt,
  NO_POPCORN,
  openAreas,
  openSpots,
  penComfort,
  pigsFound,
  placeItem,
  readyToEvolve,
  settleHerd,
  settlePopcorn,
  timeToEvolve,
  type HerdPig,
  type HerdRules,
} from '../herd';
import { seededRandom } from '../random';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

const HOUR = 3_600_000;
const rules: HerdRules = {
  // Two areas of 3 guinea pigs and 2 spots; the second opens at 2 guinea pigs found.
  areas: { pigs: 3, spots: 2, openAt: [0, 2] },
  needIntervalMs: [100, 200],
  petsChance: 0.5,
  happy: { perNeedMs: 1000, perPopcornMs: 2000, maxMs: 3000, boost: 0.5 },
  popcorn: { everyMs: [1000, 2000], lastsMs: 50 },
  earning: {
    perHour: { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 },
    comfort: { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10 },
    basicsBonus: 2,
    perComfort: 0.1,
    storeMs: 10 * HOUR,
  },
  growMs: { 1: 10 * HOUR, 2: 20 * HOUR },
};
// A small set keeps these exact: the real set's cards are checked in set.test.ts.
const set = PLACEHOLDER_SET;
// From the placeholder set: guinea pigs of rarity 1, 2 and 3, and items of rarity 1 and 3.
const COMMON = 'biscuit';
const UNCOMMON = 'nutmeg';
const GOLD = 'hazel';
const HAY = 'hay-pile';
const HOUSE = 'hidey-house';

const rng = seededRandom(7);
const pig = (cardId: string, need: HerdPig['need'] = null, extra: Partial<HerdPig> = {}): HerdPig => ({
  cardId,
  need,
  needAt: 0,
  happyUntil: 0,
  grown: 0,
  ...extra,
});

describe('joinHerd', () => {
  it('adds newcomers in order, each wanting pets, not yet grown', () => {
    expect(joinHerd([], ['a', 'b'], 3, 50)).toEqual([
      pig('a', 'pets', { needAt: 50 }),
      pig('b', 'pets', { needAt: 50 }),
    ]);
  });

  it('skips guinea pigs already in the pen and stops when it is full', () => {
    const next = joinHerd([pig('a')], ['a', 'b', 'b', 'c', 'd'], 3, 0);
    expect(next.map((p) => p.cardId)).toEqual(['a', 'b', 'c']);
  });
});

describe('areas', () => {
  it('opens the first area from the start and the rest as more guinea pigs are found', () => {
    // Items don't count, nor do several copies of one guinea pig.
    const one = { [COMMON]: 3, [HAY]: 5 };
    expect(pigsFound(one, set)).toBe(1);
    expect(openAreas({}, set, rules)).toBe(1);
    expect(openAreas(one, set, rules)).toBe(1);
    const two = { ...one, [UNCOMMON]: 1 };
    expect(openAreas(two, set, rules)).toBe(2);
    expect(openAreas({ ...two, [GOLD]: 1 }, set, rules)).toBe(areaCount(rules));
  });

  it('gives room and spots for each open area, and says what opens the next', () => {
    const one = { [COMMON]: 1 };
    const two = { [COMMON]: 1, [UNCOMMON]: 1 };
    expect([herdRoom(one, set, rules), openSpots(one, set, rules)]).toEqual([3, 2]);
    expect([herdRoom(two, set, rules), openSpots(two, set, rules)]).toEqual([6, 4]);
    expect(nextArea(one, set, rules)).toEqual({ area: 1, needed: 2 });
    expect(nextArea(two, set, rules)).toBeNull();
  });

  it('puts the first guinea pigs in the first area, and so on', () => {
    expect([0, 1, 2, 3, 5, 6].map((i) => areaOf(i, rules))).toEqual([0, 0, 0, 1, 1, 2]);
  });
});

describe('settleHerd', () => {
  it('gives a content guinea pig a need once its time comes', () => {
    const herd = [pig('a', null, { needAt: 100 })];
    expect(settleHerd(herd, rules, 99, rng)).toBe(herd);
    const [a] = settleHerd(herd, rules, 100, rng);
    expect(a.need).not.toBeNull();
  });

  it('restarts the wait when the clock went back', () => {
    const [a] = settleHerd([pig('a', null, { needAt: 10_000 })], rules, 0, rng);
    expect(a.need).toBeNull();
    expect(a.needAt).toBeGreaterThanOrEqual(100);
    expect(a.needAt).toBeLessThanOrEqual(200);
  });
});

describe('meetNeed', () => {
  it('meets the need, schedules the next and makes it happy', () => {
    const met = meetNeed([pig('a', 'carrot')], 'a', 'carrot', rules, 500, rng);
    expect(met?.kind).toBe('met');
    if (met?.kind !== 'met') return;
    const [a] = met.herd;
    expect(a.need).toBeNull();
    expect(a.needAt).toBeGreaterThanOrEqual(600);
    expect(a.happyUntil).toBe(1500);
  });

  it('adds to happy time already there, up to the limit', () => {
    const once = meetNeed([pig('a', 'pets', { happyUntil: 1200 })], 'a', 'pets', rules, 500, rng);
    expect(once?.kind === 'met' && once.herd[0].happyUntil).toBe(2200);
    const capped = meetNeed([pig('a', 'pets', { happyUntil: 3200 })], 'a', 'pets', rules, 500, rng);
    expect(capped?.kind === 'met' && capped.herd[0].happyUntil).toBe(3500);
  });

  it('refuses the wrong thing and changes nothing', () => {
    expect(meetNeed([pig('a', 'lettuce')], 'a', 'carrot', rules, 0, rng)).toEqual({ kind: 'refused', wanted: 'lettuce' });
  });

  it('returns null for a content guinea pig or one not in the herd', () => {
    expect(meetNeed([pig('a')], 'a', 'pets', rules, 0, rng)).toBeNull();
    expect(meetNeed([pig('a', 'pets')], 'b', 'pets', rules, 0, rng)).toBeNull();
  });
});

describe('popcorn', () => {
  it('start when due and end when time is up', () => {
    const herd = [pig('a')];
    const started = settlePopcorn(NO_POPCORN, herd, rules, 0, rng);
    expect(started.current).toEqual({ cardId: 'a', until: 50 });
    expect(settlePopcorn(started, herd, rules, 51, rng).current).toBeNull();
  });

  it('make a caught guinea pig happy', () => {
    const popcorn = { current: { cardId: 'a', until: 50 }, nextAt: 2000 };
    const caught = catchPopcorn(popcorn, [pig('a'), pig('b')], 'a', rules, 10);
    expect(caught?.popcorn.current).toBeNull();
    expect(caught?.herd[0].happyUntil).toBe(2010);
    expect(caught?.herd[1].happyUntil).toBe(0);
  });

  it('cannot be caught on the wrong guinea pig or too late', () => {
    const popcorn = { current: { cardId: 'a', until: 50 }, nextAt: 2000 };
    expect(catchPopcorn(popcorn, [pig('a')], 'b', rules, 10)).toBeNull();
    expect(catchPopcorn(popcorn, [pig('a')], 'a', rules, 51)).toBeNull();
  });
});

describe('the pen', () => {
  it('starts with every spot empty', () => {
    expect(emptyPen(rules)).toEqual([null, null, null, null]);
  });

  it('places owned items, one copy per spot', () => {
    const collection = { [HAY]: 2, [HOUSE]: 1 };
    let pen = placeItem(emptyPen(rules), 0, HAY, set, collection);
    pen = pen && placeItem(pen, 1, HAY, set, collection);
    expect(pen).toEqual([HAY, HAY, null, null]);
    expect(pen && placeItem(pen, 2, HAY, set, collection)).toBeNull();
    expect(pen && freeCopies(pen, collection, HAY)).toBe(0);
    // Moving the copy in a spot to that same spot is fine.
    expect(pen && freeCopies(pen, collection, HAY, 0)).toBe(1);
  });

  it('has spots for every area, and only those in open areas take items', () => {
    const collection = { [HAY]: 1 };
    expect(placeItem(emptyPen(rules), 1, HAY, set, collection, 2)).toEqual([null, HAY, null, null]);
    expect(placeItem(emptyPen(rules), 2, HAY, set, collection, 2)).toBeNull();
  });

  it('gives an older, smaller pen spots for the new areas', () => {
    expect(fitPen([HAY], rules)).toEqual([HAY, null, null, null]);
    expect(fitPen([HAY, null, HOUSE, null, HAY], rules)).toEqual([HAY, null, HOUSE, null]);
  });

  it('refuses guinea pigs, unowned items and spots that do not exist', () => {
    const collection = { [HAY]: 1, [COMMON]: 1 };
    expect(placeItem(emptyPen(rules), 0, COMMON, set, collection)).toBeNull();
    expect(placeItem(emptyPen(rules), 0, HOUSE, set, collection)).toBeNull();
    expect(placeItem(emptyPen(rules), 4, HAY, set, collection)).toBeNull();
  });

  it('clears a spot with null', () => {
    expect(placeItem([HAY, null, null, null], 0, null, set, {})).toEqual([null, null, null, null]);
  });

  it('adds up comfort by rarity and turns it into an earning boost', () => {
    const pen = [HAY, HOUSE, HAY, null];
    expect(penComfort(pen, set, rules)).toBe(6);
    expect(comfortMultiplier(pen, set, rules)).toBeCloseTo(1.6);
  });
});

describe('pen basics', () => {
  // One area of 6 spots, room for all four basics and two extras.
  const roomy: HerdRules = { ...rules, areas: { pigs: 3, spots: 6, openAt: [0, 2] } };
  const item = (id: string) => {
    const card = set.cards.find((c) => c.id === id);
    if (card?.kind !== 'item') throw new Error(`no item ${id}`);
    return card;
  };

  it('knows which basic each item gives, and which are extras', () => {
    expect(basicOf(item(HAY))).toBe('hay');
    expect(basicOf(item('water-bottle'))).toBe('water');
    expect(basicOf(item('carrots'))).toBe('food');
    expect(basicOf(item('peaflakes'))).toBe('food');
    expect(basicOf(item(HOUSE))).toBe('hideout');
    expect(basicOf(item('willow-ball'))).toBeNull();
    expect(basicOf(item('hammock'))).toBeNull();
  });

  it('lists the basics an area has, in order, each once', () => {
    const pen = fitPen(['carrots', HAY, 'pellet-bowl', null, null, null, 'water-bottle'], roomy);
    expect(areaBasics(pen, 0, set, roomy)).toEqual(['hay', 'food']);
    expect(areaBasics(pen, 1, set, roomy)).toEqual(['water']);
  });

  it('multiplies an area’s comfort when it has every basic', () => {
    const missingWater = fitPen([HAY, 'carrots', HOUSE, 'hammock'], roomy);
    expect(areaComfort(missingWater, 0, set, roomy)).toBe(1 + 1 + 4 + 7);
    const complete = fitPen([HAY, 'carrots', HOUSE, 'hammock', 'water-bottle'], roomy);
    expect(areaComfort(complete, 0, set, roomy)).toBe((1 + 1 + 4 + 7 + 1) * 2);
    expect(penComfort(complete, set, roomy)).toBe(28);
  });

  it('counts each area on its own', () => {
    const split = fitPen([HAY, 'carrots', HOUSE, null, null, null, 'water-bottle'], roomy);
    expect(penComfort(split, set, roomy)).toBe(1 + 1 + 4 + 1);
  });
});

describe('earning and growing', () => {
  const bare = emptyPen(rules);

  it('earns by rarity, more with comfort and happiness', () => {
    const herd = [pig(COMMON), pig(UNCOMMON, null, { happyUntil: 100 })];
    expect(earningRate(herd, bare, set, rules, 0)).toBe(1 + 2 * 1.5);
    expect(earningRate(herd, bare, set, rules, 100)).toBe(3);
    expect(earningRate(herd, [HAY, null, null, null], set, rules, 100)).toBeCloseTo(3.3);
  });

  it('holds up to storeMs of earnings, not counting happiness', () => {
    expect(earningsCapacity([pig(COMMON), pig(UNCOMMON)], [HAY, null, null, null], set, rules)).toBeCloseTo(33);
  });

  it('accrues coins and growth for the time passed', () => {
    const { herd, earnings } = accrue([pig(COMMON)], { waiting: 0, at: 0 }, bare, set, rules, 2 * HOUR);
    expect(earnings).toEqual({ waiting: 2, at: 2 * HOUR });
    expect(herd[0].grown).toBe(2 * HOUR);
  });

  it('counts happy time extra for both', () => {
    const { herd, earnings } = accrue([pig(COMMON, null, { happyUntil: HOUR })], { waiting: 0, at: 0 }, bare, set, rules, 2 * HOUR);
    expect(earnings.waiting).toBeCloseTo(2.5);
    expect(herd[0].grown).toBe(2.5 * HOUR);
  });

  it('stops piling up at the capacity, but never takes coins away', () => {
    const full = accrue([pig(COMMON)], { waiting: 0, at: 0 }, bare, set, rules, 50 * HOUR);
    expect(full.earnings.waiting).toBe(10);
    const over = accrue([pig(COMMON)], { waiting: 15, at: 0 }, bare, set, rules, HOUR);
    expect(over.earnings.waiting).toBe(15);
  });

  it('works out the same in one step or several', () => {
    const herd = [pig(COMMON, null, { happyUntil: 1.5 * HOUR }), pig(UNCOMMON)];
    const pen = [HOUSE, null, null, null];
    const once = accrue(herd, { waiting: 0, at: 0 }, pen, set, rules, 3 * HOUR);
    const half = accrue(herd, { waiting: 0, at: 0 }, pen, set, rules, HOUR);
    const twice = accrue(half.herd, half.earnings, pen, set, rules, 3 * HOUR);
    expect(twice.earnings.waiting).toBeCloseTo(once.earnings.waiting);
    expect(twice.herd[0].grown).toBeCloseTo(once.herd[0].grown);
  });

  it('earns nothing when the clock went back, and restarts from now', () => {
    const herd = [pig(COMMON)];
    const back = accrue(herd, { waiting: 3, at: 5 * HOUR }, bare, set, rules, HOUR);
    expect(back.earnings).toEqual({ waiting: 3, at: HOUR });
    expect(back.herd).toBe(herd);
  });

  it('grows only until ready, and not at all at a rarity that cannot evolve', () => {
    const { herd } = accrue([pig(COMMON, null, { grown: 9 * HOUR }), pig(GOLD)], { waiting: 0, at: 0 }, bare, set, rules, 5 * HOUR);
    expect(herd[0].grown).toBe(10 * HOUR);
    expect(readyToEvolve(herd[0], set, rules)).toBe(true);
    expect(herd[1].grown).toBe(0);
    expect(readyToEvolve(herd[1], set, rules)).toBe(false);
  });
});

describe('timeToEvolve', () => {
  it('counts down faster while happy', () => {
    expect(timeToEvolve(pig(COMMON, null, { grown: 4 * HOUR }), set, rules, 0)).toBe(6 * HOUR);
    // 3 happy hours grow 4.5 hours' worth; the last 1.5 take 1.5.
    expect(timeToEvolve(pig(COMMON, null, { grown: 4 * HOUR, happyUntil: 3 * HOUR }), set, rules, 0)).toBe(4.5 * HOUR);
    expect(timeToEvolve(pig(COMMON, null, { grown: 10 * HOUR }), set, rules, 0)).toBe(0);
    expect(timeToEvolve(pig(GOLD), set, rules, 0)).toBeNull();
  });
});

describe('evolveInHerd', () => {
  it('swaps the guinea pig for what it became, growth starting over', () => {
    const herd = evolveInHerd([pig('a', 'pets', { grown: 5, happyUntil: 9 }), pig('b')], 'a', 'c');
    expect(herd[0]).toEqual(pig('c', 'pets', { grown: 0, happyUntil: 9 }));
  });

  it('keeps the original if what it became already lives in the pen', () => {
    const herd = evolveInHerd([pig('a', null, { grown: 5 }), pig('c')], 'a', 'c');
    expect(herd.map((p) => p.cardId)).toEqual(['a', 'c']);
    expect(herd[0].grown).toBe(0);
  });
});

describe('next times', () => {
  it('finds the soonest need', () => {
    expect(nextNeedAt([pig('a', null, { needAt: 300 }), pig('b', null, { needAt: 200 }), pig('c', 'pets')])).toBe(200);
    expect(nextNeedAt([pig('a', 'pets')])).toBeNull();
  });

  it('includes popcorn starting or ending', () => {
    const herd = [pig('a', null, { needAt: 300 })];
    expect(nextHerdChangeAt(herd, { current: null, nextAt: 100 })).toBe(100);
    expect(nextHerdChangeAt(herd, { current: { cardId: 'a', until: 50 }, nextAt: 100 })).toBe(50);
    expect(nextHerdChangeAt([], NO_POPCORN)).toBeNull();
  });
});
