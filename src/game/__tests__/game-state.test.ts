import { addCards, copiesOf, newCardIds, progressInSet, removeCopies, spareCopies, sparesOf } from '../collection';
import { pigIn } from '../card-set';
import {
  accrued,
  addToHerd,
  careFor,
  catchZoomies,
  claim,
  collect,
  decorate,
  enteredShowToday,
  enterShow,
  evolve,
  fastForward,
  fromOldSave,
  fromVersion4Save,
  newGame,
  openPack,
  removeFromHerd,
  settle,
  type GameState,
} from '../game-state';
import { herdRoom, type HerdPig } from '../herd';
import { NO_GOALS, type GoalKind } from '../goals';
import { seededRandom } from '../random';
import { GAME_RULES } from '../rules';
import { dayKey } from '../treats';

const rules = GAME_RULES;
const [biscuit, oreo] = rules.set.cards;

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
  const price = rules.treats.packPrice;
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
    expect(state.treats).toBe(rules.treats.starting);
    const total = Object.values(state.collection).reduce((sum, n) => sum + n, 0);
    expect(total).toBe(5);
  });

  it('buys a pack with treats when no free pack is ready', () => {
    const { state, pack } = open({ ...noFreePacks(newGame(rules, 0)), treats: price + 3 });
    expect(pack.paidWith).toBe('treats');
    expect(state.treats).toBe(3);
  });

  it('returns null when there is no free pack and too few treats', () => {
    const broke = { ...noFreePacks(newGame(rules, 0)), treats: price - 1 };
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
    kinds: ['feed', 'pet', 'zoomies', 'collect'] as GoalKind[],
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
    treats: 0,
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
    expect(result?.state.treats).toBe(0);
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

  it('makes a guinea pig happy for catching zoomies, only while they last', () => {
    const zooming = withHerd({ zoomies: { current: { cardId: biscuit.id, until: now + 100 }, nextAt: now + 99_999 } });
    const caught = catchZoomies(zooming, rules, biscuit.id, now, rng);
    expect(caught?.state.zoomies.current).toBeNull();
    expect(caught?.state.herd[0].happyUntil).toBe(now + rules.herd.happy.perZoomiesMs);
    expect(caught?.state.goals.progress).toEqual({ zoomies: 1 });
    expect(catchZoomies(zooming, rules, biscuit.id, now + 101, rng)).toBeNull();
  });

  it('earns treats on its own, collected whole', () => {
    const commons = rules.set.cards.filter((c) => c.kind === 'pig' && c.rarity === 1);
    const state = withHerd({ herd: commons.map((c) => pig(c.id)) });
    const perHour = rules.herd.earning.perHour[1] * commons.length;
    const collected = collect(state, rules, now + 6 * HOUR, rng);
    expect(collected?.treats).toBe(Math.floor(6 * perHour));
    expect(collected?.state.treats).toBe(collected?.treats);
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

  it('settles needs and goals, and zoomies only for the pen', () => {
    const state = withHerd({
      herd: [pig(biscuit.id, { needAt: now + 1000 })],
      zoomies: { current: null, nextAt: now + 500 },
    });
    expect(settle(state, rules, now, rng)).toBe(state);
    expect(settle(state, rules, now + 1000, rng).herd[0].need).not.toBeNull();
    expect(settle(state, rules, now + 600, rng).zoomies).toBe(state.zoomies);
    expect(settle(state, rules, now + 600, rng, true).zoomies.current?.cardId).toBe(biscuit.id);
    expect(settle({ ...state, goals: NO_GOALS }, rules, now, rng).goals.day).toBe(dayKey(now));
  });
});

describe('goals and the show', () => {
  const rng = seededRandom(8);
  const now = new Date(2026, 11, 4, 9).getTime();

  it('claims a finished goal for treats', () => {
    const state: GameState = {
      ...newGame(rules, now),
      goals: { day: dayKey(now), kinds: ['open'], progress: { open: 2 }, claimed: [], bonusClaimed: false },
    };
    const claimed = claim(state, rules, 'open', now);
    expect(claimed?.treats).toBe(rules.goals.reward);
    expect(claimed?.state.treats).toBe(state.treats + rules.goals.reward);
    expect(claim(claimed!.state, rules, 'open', now)).toBeNull();
    expect(claim(claimed!.state, rules, 'bonus', now)?.treats).toBe(rules.goals.bonus);
  });

  it('enters an owned card in the show once a day', () => {
    const state: GameState = { ...newGame(rules, now), collection: { [oreo.id]: 1 } };
    const entered = enterShow(state, rules, oreo.id, now, rng);
    if (!entered) throw new Error('expected a result');
    const { result } = entered;
    expect(result.day).toBe(dayKey(now));
    expect(result.place).toBeGreaterThanOrEqual(1);
    expect(result.place).toBeLessThanOrEqual(rules.show.rivals + 1);
    expect(entered.state.treats).toBe(state.treats + result.treats);
    expect(entered.state.lastShow).toEqual(result);
    if (result.place <= 3) expect(entered.state.rosettes[oreo.id][result.place - 1]).toBe(1);
    expect(enteredShowToday(entered.state, now)).toBe(true);
    expect(enterShow(entered.state, rules, oreo.id, now, rng)).toBeNull();
    expect(enterShow(entered.state, rules, oreo.id, now + 24 * 3600_000, rng)).not.toBeNull();
  });

  it("refuses a card the player doesn't own", () => {
    expect(enterShow(newGame(rules, now), rules, oreo.id, now, rng)).toBeNull();
  });

  it('gives a bonus to a guinea pig that is happy in the herd', () => {
    const base: GameState = { ...newGame(rules, now), collection: { [oreo.id]: 1 } };
    const happy: GameState = {
      ...base,
      herd: [{ cardId: oreo.id, need: null, needAt: now, happyUntil: now + 1000, grown: 0 }],
    };
    expect(enterShow(base, rules, oreo.id, now, seededRandom(1))?.result.score.carePoints).toBe(0);
    expect(enterShow(happy, rules, oreo.id, now, seededRandom(1))?.result.score.carePoints).toBe(rules.show.happyBonus);
  });

  it("won't enter an item", () => {
    const state: GameState = { ...newGame(rules, now), collection: { 'hay-pile': 1 } };
    expect(enterShow(state, rules, 'hay-pile', now, rng)).toBeNull();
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

  it('keeps a version 3 save’s herd, goals and show, with an empty pen', () => {
    const lastShow = {
      day: '2026-12-04',
      classId: 'dutch',
      cardId: oreo.id,
      score: { inClass: true, classPoints: 50, rarityPoints: 4, friendshipPoints: 10, luckPoints: 3, total: 67 },
      place: 2,
      rivals: [],
      treats: 8,
      remark: 'Lovely.',
    };
    const goals = { day: '2026-12-04', kinds: ['feed'] as GoalKind[], progress: { feed: 1 }, claimed: [], bonusClaimed: false };
    const state = fromOldSave(
      {
        collection: { [oreo.id]: 1, [biscuit.id]: 1 },
        packTimer: { stored: 0, since: 2 },
        treats: 9,
        herd: [{ cardId: oreo.id, need: 'pepper', needAt: 3 }],
        zoomies: { current: null, nextAt: 40 },
        goals,
        lastShow,
        rosettes: { [oreo.id]: [0, 1, 0] },
      },
      rules,
      7,
    );
    expect(state.herd).toEqual([{ cardId: oreo.id, need: 'pepper', needAt: 3, happyUntil: 0, grown: 0 }]);
    expect(state.pen.every((spot) => spot === null)).toBe(true);
    expect(state.earnings).toEqual({ waiting: 0, at: 7 });
    expect(state.goals).toEqual(goals);
    expect(state.lastShow?.score.carePoints).toBe(10);
    expect(state.rosettes).toEqual({ [oreo.id]: [0, 1, 0] });
    expect(state.packTimer).toEqual({ stored: 0, since: 2 });
  });

  it('starts fresh from an empty save', () => {
    expect(fromOldSave({}, rules, 0)).toEqual(newGame(rules, 0));
  });
});

describe('fromVersion4Save', () => {
  it('gives a one-area pen spots for every area, keeping its items', () => {
    const saved = { ...newGame(rules, 0), treats: 9, pen: ['hay-pile', null, null, null, null, 'carrots'] };
    const state = fromVersion4Save(saved, rules);
    expect(state.pen).toHaveLength(rules.herd.areas.openAt.length * rules.herd.areas.spots);
    expect(state.pen.slice(0, 6)).toEqual(saved.pen);
    expect(state.pen.slice(6).every((spot) => spot === null)).toBe(true);
    expect(state.treats).toBe(9);
  });
});
