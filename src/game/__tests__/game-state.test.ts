import { addCards, copiesOf, newCardIds, progressInSet, removeCopies, spareCopies, sparesOf } from '../collection';
import {
  careFor,
  catchZoomies,
  claim,
  enteredShowToday,
  enterShow,
  fromOldSave,
  newGame,
  openPack,
  settle,
  type GameState,
} from '../game-state';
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

  it('puts new guinea pigs in the herd', () => {
    const { state, pack } = open(newGame(rules, 0), 42);
    expect(state.herd.map((pig) => pig.cardId)).toEqual(pack.newCardIds.slice(0, rules.herd.size));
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
  const now = new Date(2026, 11, 4, 9).getTime();
  const goals = { day: dayKey(now), kinds: ['feed', 'pet', 'zoomies'] as GoalKind[], progress: {}, claimed: [], bonusClaimed: false };
  const withHerd = (overrides: Partial<GameState> = {}): GameState => ({
    ...newGame(rules, now),
    treats: 0,
    goals,
    herd: [
      { cardId: biscuit.id, need: 'pets', needAt: 0, friendship: 0 },
      { cardId: oreo.id, need: 'lettuce', needAt: 0, friendship: 0 },
    ],
    ...overrides,
  });

  it('earns the reward, friendship and goal progress for what a guinea pig wanted', () => {
    const result = careFor(withHerd(), rules, oreo.id, 'lettuce', now, rng);
    expect(result?.care).toEqual({ kind: 'met', need: 'lettuce', treats: rules.herd.reward.food, levelUp: null, gift: 0 });
    expect(result?.state.treats).toBe(rules.herd.reward.food);
    expect(result?.state.treatsToday).toEqual({ day: dayKey(now), earned: rules.herd.reward.food });
    expect(result?.state.herd[1]).toMatchObject({ need: null, friendship: rules.herd.friendship.perCare });
    expect(result?.state.goals.progress).toEqual({ feed: 1 });
  });

  it('changes nothing when offered the wrong thing', () => {
    const state = withHerd();
    const result = careFor(state, rules, oreo.id, 'carrot', now, rng);
    expect(result?.care).toEqual({ kind: 'refused', wanted: 'lettuce' });
    expect(result?.state).toBe(state);
  });

  it('gives a gift on reaching a friendship level, even past the cap', () => {
    const almost = rules.herd.friendship.levels[0] - rules.herd.friendship.perCare;
    const capped = withHerd({
      treatsToday: { day: dayKey(now), earned: rules.treats.dailyCap },
      herd: [{ cardId: biscuit.id, need: 'pets', needAt: 0, friendship: almost }],
    });
    const result = careFor(capped, rules, biscuit.id, 'pets', now, rng);
    const gift = rules.herd.friendship.giftPerLevel;
    expect(result?.care).toMatchObject({ kind: 'met', treats: 0, levelUp: 1, gift });
    expect(result?.state.treats).toBe(gift);
  });

  it("returns null for a guinea pig that doesn't want anything", () => {
    const content = withHerd({ herd: [{ cardId: biscuit.id, need: null, needAt: now + 1000, friendship: 0 }] });
    expect(careFor(content, rules, biscuit.id, 'pets', now, rng)).toBeNull();
  });

  it('pays for catching zoomies only while they last', () => {
    const zooming = withHerd({ zoomies: { current: { cardId: biscuit.id, until: now + 100 }, nextAt: now + 99_999 } });
    const caught = catchZoomies(zooming, rules, biscuit.id, now, rng);
    expect(caught?.thanks.treats).toBe(rules.herd.zoomies.reward);
    expect(caught?.state.zoomies.current).toBeNull();
    expect(caught?.state.herd[0].friendship).toBe(rules.herd.friendship.perZoomies);
    expect(caught?.state.goals.progress).toEqual({ zoomies: 1 });
    expect(catchZoomies(zooming, rules, biscuit.id, now + 101, rng)).toBeNull();
  });

  it('settles needs and goals, and zoomies only for the pen', () => {
    const state = withHerd({
      herd: [{ cardId: biscuit.id, need: null, needAt: now + 1000, friendship: 0 }],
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

  it('counts friendship for a guinea pig in the herd', () => {
    const levels = rules.herd.friendship.levels;
    const base: GameState = { ...newGame(rules, now), collection: { [oreo.id]: 1 } };
    const loved: GameState = { ...base, herd: [{ cardId: oreo.id, need: null, needAt: now, friendship: levels[1] }] };
    expect(enterShow(base, rules, oreo.id, now, seededRandom(1))?.result.score.friendshipPoints).toBe(0);
    expect(enterShow(loved, rules, oreo.id, now, seededRandom(1))?.result.score.friendshipPoints).toBe(2 * rules.show.perFriendshipLevel);
  });
});

describe('fromOldSave', () => {
  it('keeps a version 1 save’s collection and timer, and forms a herd', () => {
    const owned = rules.set.cards.slice(0, 8);
    const collection = Object.fromEntries(owned.map((card) => [card.id, 2]));
    const packTimer = { stored: 1, since: 5 };
    const state = fromOldSave({ collection, packTimer, packsSince: { 1: 0, 2: 0, 3: 1, 4: 6 }, packsOpened: 9 }, rules, 7);
    expect(state.collection).toEqual(collection);
    expect(state.packTimer).toEqual(packTimer);
    expect(state.packsOpened).toBe(9);
    expect(state.packsSince).toEqual({ 1: 0, 2: 0, 3: 1, 4: 6, 5: 0 });
    expect(state.herd.map((pig) => pig.cardId)).toEqual(owned.slice(0, rules.herd.size).map((card) => card.id));
  });

  it('keeps a version 2 save’s treats and herd, with a full timer', () => {
    const state = fromOldSave(
      {
        collection: { [oreo.id]: 1 },
        treats: 17,
        treatsToday: { day: '2026-12-04', earned: 6 },
        herd: [{ cardId: oreo.id, need: 'food', needAt: 3 }],
      },
      rules,
      7,
    );
    expect(state.treats).toBe(17);
    expect(state.treatsToday).toEqual({ day: '2026-12-04', earned: 6 });
    expect(state.herd).toEqual([{ cardId: oreo.id, need: 'carrot', needAt: 3, friendship: 0 }]);
    expect(state.packTimer.stored).toBe(rules.timer.maxStored);
  });

  it('starts fresh from an empty save', () => {
    expect(fromOldSave({}, rules, 0)).toEqual(newGame(rules, 0));
  });
});
