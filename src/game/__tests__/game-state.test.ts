import { addCards, copiesOf, newCardIds, progressInSet, removeCopies, spareCopies, sparesOf } from '../collection';
import { pigIn } from '../card-set';
import {
  accrued,
  addToHerd,
  careFor,
  catchPopcorn,
  claim,
  collect,
  decorate,
  evolve,
  fastForward,
  fromOldSave,
  fromVersion4Save,
  fromVersion5Save,
  fromVersion6Save,
  newGame,
  openPack,
  removeFromHerd,
  settle,
  type GameState,
  type SavedVersion6,
} from '../game-state';
import { herdRoom, type HerdPig } from '../herd';
import { NO_GOALS, type GoalKind } from '../goals';
import { seededRandom } from '../random';
import { GAME_RULES, type GameRules } from '../rules';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';
import { dayKey } from '../coins';

// A small set keeps these exact: the real set's cards are checked in set.test.ts. Its 12
// guinea pigs open the pen's areas sooner than the real set's 80.
const rules: GameRules = {
  ...GAME_RULES,
  set: PLACEHOLDER_SET,
  herd: { ...GAME_RULES.herd, areas: { ...GAME_RULES.herd.areas, openAt: [0, 8, 12] } },
};
const [biscuit, oreo] = rules.set.cards;

/** A new game as version 6 saved it, before treats became coins and zoomies became popcorn. */
function version6Game(gameRules: GameRules, now: number): SavedVersion6 {
  const { coins, popcorn, ...rest } = newGame(gameRules, now);
  return { ...rest, treats: coins, zoomies: popcorn };
}

describe('collection', () => {
  it('counts copies', () => {
    const collection = addCards({}, [biscuit, oreo, biscuit]);
    expect(copiesOf(collection, biscuit.id)).toBe(2);
    expect(copiesOf(collection, oreo.id)).toBe(1);
    expect(copiesOf(collection, 'nobody')).toBe(0);
  });

  it('lists each new card once, in pack order', () => {
    expect(newCardIds({ [oreo.id]: 1 }, [biscuit, oreo, biscuit])).toEqual([biscuit.id]);
  });

  it('tracks set progress by distinct cards', () => {
    const collection = addCards({}, [biscuit, biscuit, oreo]);
    expect(progressInSet(collection, rules.set)).toEqual({ owned: 2, total: rules.set.cards.length });
  });

  it('counts spare copies beyond the first of each card', () => {
    expect(spareCopies({})).toBe(0);
    expect(spareCopies(addCards({}, [biscuit, biscuit, biscuit, oreo]))).toBe(2);
    expect(sparesOf({ [biscuit.id]: 3 }, biscuit.id)).toBe(2);
    expect(sparesOf({}, biscuit.id)).toBe(0);
  });

  it('removes copies, dropping cards that reach zero', () => {
    const collection = { [biscuit.id]: 3, [oreo.id]: 1 };
    expect(removeCopies(collection, [biscuit.id, biscuit.id, oreo.id])).toEqual({ [biscuit.id]: 1 });
    expect(collection).toEqual({ [biscuit.id]: 3, [oreo.id]: 1 });
  });
});

describe('openPack', () => {
  const rng = seededRandom(5);
  const price = rules.coins.packPrice;
  const noFreePacks = (state: GameState): GameState => ({ ...state, packTimer: { stored: 0, since: 0 } });

  function open(state: GameState, now = 0) {
    const result = openPack(state, rules, now, rng);
    if (!result) throw new Error('could not open a pack');
    return result;
  }

  it('opens a free pack first and adds its cards to the collection', () => {
    const { state, pack } = open(newGame(rules, 0));
    expect(pack.paidWith).toBe('free');
    expect(pack.cards).toHaveLength(5);
    expect(state.packsOpened).toBe(1);
    expect(state.packTimer.stored).toBe(rules.timer.maxStored - 1);
    expect(state.coins).toBe(rules.coins.starting);
    const total = Object.values(state.collection).reduce((sum, n) => sum + n, 0);
    expect(total).toBe(5);
  });

  it('buys a pack with coins when no free pack is ready', () => {
    const { state, pack } = open({ ...noFreePacks(newGame(rules, 0)), coins: price + 3 });
    expect(pack.paidWith).toBe('coins');
    expect(state.coins).toBe(3);
  });

  it('returns null when there is no free pack and too few coins', () => {
    const broke = { ...noFreePacks(newGame(rules, 0)), coins: price - 1 };
    expect(openPack(broke, rules, 0, rng)).toBeNull();
    expect(openPack(broke, rules, rules.timer.intervalMs, rng)?.pack.paidWith).toBe('free');
  });

  it('marks only cards the player did not own as new', () => {
    const first = open(newGame(rules, 0));
    expect(first.pack.newCardIds).toEqual([...new Set(first.pack.cards.map((c) => c.id))]);
    const second = open(first.state);
    for (const id of second.pack.newCardIds) expect(first.state.collection[id]).toBeUndefined();
  });

  it('puts new guinea pigs in the herd, but not items', () => {
    const { state, pack } = open(newGame(rules, 0), 42);
    const newPigs = pack.newCardIds.filter((id) => pigIn(rules.set, id));
    expect(state.herd.map((pig) => pig.cardId)).toEqual(newPigs.slice(0, herdRoom(state.collection, rules.set, rules.herd)));
    expect(state.herd.every((pig) => pig.need === 'pets' && pig.needAt === 42)).toBe(true);
  });

  it("counts toward today's goals", () => {
    const now = new Date(2026, 11, 4, 9).getTime();
    const start = { ...newGame(rules, now), goals: { day: dayKey(now), kinds: ['open', 'newCard'] as GoalKind[], progress: {}, claimed: [], bonusClaimed: false } };
    const { state, pack } = open(start, now);
    expect(state.goals.progress).toEqual({ open: 1, newCard: pack.newCardIds.length });
  });

  it('saves as plain JSON', () => {
    const { state } = open(newGame(rules, 0));
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});

describe('the herd', () => {
  const rng = seededRandom(6);
  const HOUR = 3_600_000;
  const now = new Date(2026, 11, 4, 9).getTime();
  const goals = {
    day: dayKey(now),
    kinds: ['feed', 'pet', 'popcorn', 'collect'] as GoalKind[],
    progress: {},
    claimed: [],
    bonusClaimed: false,
  };
  const pig = (cardId: string, extra: Partial<HerdPig> = {}): HerdPig => ({
    cardId,
    need: null,
    needAt: now + HOUR,
    happyUntil: 0,
    grown: 0,
    ...extra,
  });
  const withHerd = (overrides: Partial<GameState> = {}): GameState => ({
    ...newGame(rules, now),
    coins: 0,
    goals,
    collection: { [biscuit.id]: 1, [oreo.id]: 1 },
    herd: [pig(biscuit.id, { need: 'pets' }), pig(oreo.id, { need: 'lettuce' })],
    ...overrides,
  });

  it('makes a guinea pig happy when it gets what it wanted, and counts the goal', () => {
    const result = careFor(withHerd(), rules, oreo.id, 'lettuce', now, rng);
    expect(result?.care).toEqual({ kind: 'met', need: 'lettuce' });
    expect(result?.state.herd[1]).toMatchObject({ need: null, happyUntil: now + rules.herd.happy.perNeedMs });
    expect(result?.state.goals.progress).toEqual({ feed: 1 });
    expect(result?.state.coins).toBe(0);
  });

  it('changes nothing when offered the wrong thing', () => {
    const state = withHerd();
    const result = careFor(state, rules, oreo.id, 'carrot', now, rng);
    expect(result?.care).toEqual({ kind: 'refused', wanted: 'lettuce' });
    expect(result?.state).toBe(state);
  });

  it("returns null for a guinea pig that doesn't want anything", () => {
    expect(careFor(withHerd({ herd: [pig(biscuit.id)] }), rules, biscuit.id, 'pets', now, rng)).toBeNull();
  });

  it('makes a guinea pig happy for catching it popcorning, only while it lasts', () => {
    const zooming = withHerd({ popcorn: { current: { cardId: biscuit.id, until: now + 100 }, nextAt: now + 99_999 } });
    const caught = catchPopcorn(zooming, rules, biscuit.id, now, rng);
    expect(caught?.state.popcorn.current).toBeNull();
    expect(caught?.state.herd[0].happyUntil).toBe(now + rules.herd.happy.perPopcornMs);
    expect(caught?.state.goals.progress).toEqual({ popcorn: 1 });
    expect(catchPopcorn(zooming, rules, biscuit.id, now + 101, rng)).toBeNull();
  });

  it('earns coins on its own, collected whole', () => {
    const commons = rules.set.cards.filter((c) => c.kind === 'pig' && c.rarity === 1);
    const state = withHerd({ herd: commons.map((c) => pig(c.id)) });
    const perHour = rules.herd.earning.perHour[1] * commons.length;
    const collected = collect(state, rules, now + 6 * HOUR, rng);
    expect(collected?.coins).toBe(Math.floor(6 * perHour));
    expect(collected?.state.coins).toBe(collected?.coins);
    expect(collected?.state.earnings.waiting).toBeCloseTo(6 * perHour - Math.floor(6 * perHour));
    expect(collected?.state.goals.progress).toEqual({ collect: 1 });
    expect(collect(state, rules, now + 60_000, rng)).toBeNull();
  });

  it('settles earnings before the herd changes, so nobody earns for time they were away', () => {
    const state = withHerd({ herd: [pig(biscuit.id)], collection: { [biscuit.id]: 1, [oreo.id]: 1 } });
    const added = addToHerd(state, rules, oreo.id, now + 10 * HOUR)?.state;
    expect(added?.herd.map((p) => p.cardId)).toEqual([biscuit.id, oreo.id]);
    // Ten hours of Biscuit alone, then one hour of both.
    const after = added && accrued(added, rules, now + 11 * HOUR);
    const { perHour, storeMs } = rules.herd.earning;
    const expected = Math.min(10 * perHour[1], (storeMs / HOUR) * perHour[1]) + perHour[1] + perHour[oreo.rarity];
    expect(after?.earnings.waiting).toBeCloseTo(expected);
  });

  it('lets the player choose who lives in the herd', () => {
    const state = withHerd({ herd: [], collection: { [biscuit.id]: 1, 'hay-pile': 1 } });
    const added = addToHerd(state, rules, biscuit.id, now);
    expect(added?.state.herd.map((p) => p.cardId)).toEqual([biscuit.id]);
    expect(addToHerd(added!.state, rules, biscuit.id, now)).toBeNull();
    expect(addToHerd(state, rules, oreo.id, now)).toBeNull();
    expect(addToHerd(state, rules, 'hay-pile', now)).toBeNull();
    const removed = removeFromHerd(added!.state, rules, biscuit.id, now);
    expect(removed?.state.herd).toEqual([]);
    expect(removeFromHerd(removed!.state, rules, biscuit.id, now)).toBeNull();
  });

  it('keeps the herd to the room in its open areas, which grows as more guinea pigs are found', () => {
    const { pigs, openAt } = rules.herd.areas;
    const all = rules.set.cards.filter((c) => c.kind === 'pig');
    // One short of opening the second area: room for the first area's guinea pigs only.
    const found = all.slice(0, openAt[1] - 1);
    const collection = Object.fromEntries(found.map((c) => [c.id, 1]));
    const full = withHerd({ collection, herd: found.slice(0, pigs).map((c) => pig(c.id)) });
    expect(addToHerd(full, rules, found[pigs].id, now)).toBeNull();
    // Finding one more opens the second area.
    const more = { ...full, collection: { ...collection, [all[openAt[1] - 1].id]: 1 } };
    expect(addToHerd(more, rules, found[pigs].id, now)?.state.herd).toHaveLength(pigs + 1);
  });

  it('decorates only the spots of open areas', () => {
    const { spots, openAt } = rules.herd.areas;
    const state = withHerd({ collection: { 'hay-pile': 1 } });
    expect(decorate(state, rules, spots - 1, 'hay-pile', now)).not.toBeNull();
    expect(decorate(state, rules, spots, 'hay-pile', now)).toBeNull();
    const found = rules.set.cards.filter((c) => c.kind === 'pig').slice(0, openAt[1]);
    const more = { ...state, collection: { ...state.collection, ...Object.fromEntries(found.map((c) => [c.id, 1])) } };
    expect(decorate(more, rules, spots, 'hay-pile', now)?.state.pen[spots]).toBe('hay-pile');
  });

  it('decorates the pen with owned items, and comfort raises earnings', () => {
    const state = withHerd({ herd: [pig(biscuit.id)], collection: { [biscuit.id]: 1, 'hidey-house': 1 } });
    const decorated = decorate(state, rules, 0, 'hidey-house', now)?.state;
    expect(decorated?.pen[0]).toBe('hidey-house');
    expect(decorate(state, rules, 0, biscuit.id, now)).toBeNull();
    expect(decorate(decorated!, rules, 1, 'hidey-house', now)).toBeNull();
    const plain = accrued(state, rules, now + HOUR).earnings.waiting;
    const comfy = accrued(decorated!, rules, now + HOUR).earnings.waiting;
    expect(comfy / plain).toBeCloseTo(1 + rules.herd.earning.comfort[3] * rules.herd.earning.perComfort);
  });

  it('evolves a grown guinea pig into a rarer one like it, keeping the original', () => {
    const grown = withHerd({ herd: [pig(biscuit.id, { grown: rules.herd.growMs[1] })] });
    const result = evolve(grown, rules, biscuit.id, now, seededRandom(3));
    if (!result) throw new Error('expected it to evolve');
    const { state, evolved } = result;
    expect(evolved.from.id).toBe(biscuit.id);
    expect(evolved.card.rarity).toBe(2);
    expect(state.collection[biscuit.id]).toBe(1);
    expect(state.collection[evolved.card.id]).toBe((grown.collection[evolved.card.id] ?? 0) + 1);
    expect(state.herd[0]).toMatchObject({ cardId: evolved.card.id, grown: 0 });
    expect(evolved.isNew).toBe(true);
  });

  it('will not evolve a guinea pig that has not grown enough, or one outside the herd', () => {
    const young = withHerd({ herd: [pig(biscuit.id, { grown: 1000 })] });
    expect(evolve(young, rules, biscuit.id, now, rng)).toBeNull();
    expect(evolve(young, rules, oreo.id, now, rng)).toBeNull();
  });

  it('grows guinea pigs over time until they can evolve', () => {
    const state = withHerd({ herd: [pig(biscuit.id)] });
    const needed = rules.herd.growMs[1] ?? 0;
    const later = fastForward(state, rules, needed, now);
    expect(later.herd[0].grown).toBe(needed);
    expect(evolve(later, rules, biscuit.id, now, rng)).not.toBeNull();
  });

  it('settles needs and goals, and popcorn only for the pen', () => {
    const state = withHerd({
      herd: [pig(biscuit.id, { needAt: now + 1000 })],
      popcorn: { current: null, nextAt: now + 500 },
    });
    expect(settle(state, rules, now, rng)).toBe(state);
    expect(settle(state, rules, now + 1000, rng).herd[0].need).not.toBeNull();
    expect(settle(state, rules, now + 600, rng).popcorn).toBe(state.popcorn);
    expect(settle(state, rules, now + 600, rng, true).popcorn.current?.cardId).toBe(biscuit.id);
    expect(settle({ ...state, goals: NO_GOALS }, rules, now, rng).goals.day).toBe(dayKey(now));
  });
});

describe('goals', () => {
  const now = new Date(2026, 11, 4, 9).getTime();

  it('claims a finished goal for coins', () => {
    const state: GameState = {
      ...newGame(rules, now),
      goals: { day: dayKey(now), kinds: ['open'], progress: { open: 2 }, claimed: [], bonusClaimed: false },
    };
    const claimed = claim(state, rules, 'open', now);
    expect(claimed?.coins).toBe(rules.goals.reward);
    expect(claimed?.state.coins).toBe(state.coins + rules.goals.reward);
    expect(claim(claimed!.state, rules, 'open', now)).toBeNull();
    expect(claim(claimed!.state, rules, 'bonus', now)?.coins).toBe(rules.goals.bonus);
  });
});

describe('fromOldSave', () => {
  it('keeps a version 1 save’s collection and timer, and forms a herd of guinea pigs', () => {
    const owned = rules.set.cards.slice(0, 8);
    const collection = Object.fromEntries(owned.map((card) => [card.id, 2]));
    const packTimer = { stored: 1, since: 5 };
    const state = fromOldSave({ collection, packTimer, packsSince: { 1: 0, 2: 0, 3: 1, 4: 6 }, packsOpened: 9 }, rules, 7);
    expect(state.collection).toEqual(collection);
    expect(state.packTimer).toEqual(packTimer);
    expect(state.packsOpened).toBe(9);
    expect(state.packsSince).toEqual({ 1: 0, 2: 0, 3: 1, 4: 6, 5: 0 });
    expect(state.herd.map((pig) => pig.cardId)).toEqual(
      owned.slice(0, herdRoom(collection, rules.set, rules.herd)).map((card) => card.id),
    );
    expect(state.herd[0]).toMatchObject({ happyUntil: 0, grown: 0 });
  });

  it('keeps a version 2 save’s treats and herd, with a full timer', () => {
    const state = fromOldSave(
      { collection: { [oreo.id]: 1 }, treats: 17, herd: [{ cardId: oreo.id, need: 'food', needAt: 3 }] },
      rules,
      7,
    );
    expect(state.treats).toBe(17);
    expect(state.herd).toEqual([{ cardId: oreo.id, need: 'carrot', needAt: 3, happyUntil: 0, grown: 0 }]);
    expect(state.packTimer.stored).toBe(rules.timer.maxStored);
  });

  it('keeps a version 3 save’s herd and goals, with an empty pen', () => {
    const goals = { day: '2026-12-04', kinds: ['feed'] as GoalKind[], progress: { feed: 1 }, claimed: [], bonusClaimed: false };
    const state = fromOldSave(
      {
        collection: { [oreo.id]: 1, [biscuit.id]: 1 },
        packTimer: { stored: 0, since: 2 },
        treats: 9,
        herd: [{ cardId: oreo.id, need: 'pepper', needAt: 3 }],
        zoomies: { current: null, nextAt: 40 },
        goals,
      },
      rules,
      7,
    );
    expect(state.herd).toEqual([{ cardId: oreo.id, need: 'pepper', needAt: 3, happyUntil: 0, grown: 0 }]);
    expect(state.pen.every((spot) => spot === null)).toBe(true);
    expect(state.earnings).toEqual({ waiting: 0, at: 7 });
    expect(state.goals).toEqual(goals);
    expect(state.packTimer).toEqual({ stored: 0, since: 2 });
  });

  it('starts fresh from an empty save', () => {
    expect(fromOldSave({}, rules, 0)).toEqual(version6Game(rules, 0));
  });
});

describe('fromVersion4Save', () => {
  it('gives a one-area pen spots for every area, keeping its items', () => {
    const saved = { ...version6Game(rules, 0), treats: 9, pen: ['hay-pile', null, null, null, null, 'carrots'] };
    const state = fromVersion4Save(saved, rules);
    expect(state.pen).toHaveLength(rules.herd.areas.openAt.length * rules.herd.areas.spots);
    expect(state.pen.slice(0, 6)).toEqual(saved.pen);
    expect(state.pen.slice(6).every((spot) => spot === null)).toBe(true);
    expect(state.treats).toBe(9);
  });
});

describe('fromVersion5Save', () => {
  // The upgrade moves a save from the placeholder cards to the real set, so it uses the real rules.
  const real = GAME_RULES;
  const now = new Date(2026, 11, 4, 9).getTime();
  const pig = (cardId: string): HerdPig => ({ cardId, need: null, needAt: now, happyUntil: 0, grown: 5 });

  it('drops the show, and moves renamed cards to their new ids', () => {
    const saved = {
      ...version6Game(real, now),
      collection: { oreo: 2, biscuit: 1, ghost: 3, 'hay-pile': 1 },
      herd: [pig('oreo'), pig('ghost'), pig('biscuit')],
      pen: ['hay-pile', 'ghost', null],
      zoomies: { current: { cardId: 'oreo', until: now + 5 }, nextAt: now + 60 },
      goals: { day: dayKey(now), kinds: ['feed', 'show', 'open'], progress: { feed: 1, show: 1 }, claimed: ['show'], bonusClaimed: false },
      lastShow: { day: dayKey(now) },
      rosettes: { oreo: [1, 0, 0] },
    };
    const state = fromVersion5Save(saved, real);
    expect(state.collection).toEqual({ cookie: 2, biscuit: 1, 'hay-pile': 1 });
    expect(state.herd.map((p) => p.cardId)).toEqual(['cookie', 'biscuit']);
    expect(state.herd[0].grown).toBe(5);
    expect(state.pen.slice(0, 3)).toEqual(['hay-pile', null, null]);
    expect(state.pen).toHaveLength(real.herd.areas.openAt.length * real.herd.areas.spots);
    expect(state.zoomies.current?.cardId).toBe('cookie');
    expect(state.goals).toMatchObject({ kinds: ['feed', 'open'], claimed: [], progress: { feed: 1 } });
    expect(state).not.toHaveProperty('lastShow');
    expect(state).not.toHaveProperty('rosettes');
  });

  it('keeps a herd to the room the real set gives it, first come first kept', () => {
    const ids = ['biscuit', 'cookie', 'clover', 'nutmeg', 'pepper', 'marble', 'waffles'];
    const saved = { ...version6Game(real, now), collection: Object.fromEntries(ids.map((id) => [id, 1])), herd: ids.map(pig) };
    expect(fromVersion5Save(saved, real).herd.map((p) => p.cardId)).toEqual(ids.slice(0, real.herd.areas.pigs));
  });

  it('stops zoomies for a guinea pig the set no longer has', () => {
    const saved = { ...version6Game(real, now), zoomies: { current: { cardId: 'ghost', until: now + 5 }, nextAt: now + 60 } };
    expect(fromVersion5Save(saved, real).zoomies).toEqual({ current: null, nextAt: now + 60 });
  });
});

describe('fromVersion6Save', () => {
  const now = new Date(2026, 11, 7, 9).getTime();

  it('turns treats into coins and zoomies into popcorn, goals included', () => {
    const saved: SavedVersion6 = {
      ...version6Game(rules, now),
      collection: { [biscuit.id]: 1 },
      herd: [{ cardId: biscuit.id, need: null, needAt: now + 60, happyUntil: 0, grown: 0 }],
      treats: 23,
      zoomies: { current: { cardId: biscuit.id, until: now + 5 }, nextAt: now + 60 },
      goals: { day: dayKey(now), kinds: ['feed', 'zoomies'], progress: { zoomies: 1 }, claimed: ['zoomies'], bonusClaimed: false },
    };
    const state = fromVersion6Save(saved, rules);
    expect(state.coins).toBe(23);
    expect(state.popcorn).toEqual(saved.zoomies);
    expect(state.goals).toEqual({ day: dayKey(now), kinds: ['feed', 'popcorn'], progress: { popcorn: 1 }, claimed: ['popcorn'], bonusClaimed: false });
    expect(state).not.toHaveProperty('treats');
    expect(state).not.toHaveProperty('zoomies');
  });

  it('trims a herd too big for its open areas, and stops popcorn for a guinea pig it trims', () => {
    const { pigs, openAt } = rules.herd.areas;
    // One more guinea pig than the first area holds, too few found to open the second.
    const found = rules.set.cards.filter((c) => c.kind === 'pig').slice(0, pigs + 1);
    expect(found.length).toBeLessThan(openAt[1]);
    const last = found[pigs].id;
    const saved: SavedVersion6 = {
      ...version6Game(rules, now),
      collection: Object.fromEntries(found.map((c) => [c.id, 1])),
      herd: found.map((c): HerdPig => ({ cardId: c.id, need: null, needAt: now + 60, happyUntil: 0, grown: 0 })),
      zoomies: { current: { cardId: last, until: now + 5 }, nextAt: now + 60 },
    };
    const state = fromVersion6Save(saved, rules);
    expect(state.herd.map((p) => p.cardId)).toEqual(found.slice(0, pigs).map((c) => c.id));
    expect(state.popcorn).toEqual({ current: null, nextAt: now + 60 });
  });
});
