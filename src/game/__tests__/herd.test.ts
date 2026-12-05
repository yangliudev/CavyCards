import {
  befriend,
  catchZoomies,
  friendshipLevel,
  joinHerd,
  meetNeed,
  nextHerdChangeAt,
  nextNeedAt,
  NO_ZOOMIES,
  settleHerd,
  settleZoomies,
  type HerdPig,
  type HerdRules,
} from '../herd';
import { seededRandom } from '../random';

const rules: HerdRules = {
  size: 3,
  needIntervalMs: [100, 200],
  petsChance: 0.5,
  reward: { food: 3, pets: 2 },
  friendship: { perCare: 1, perZoomies: 2, levels: [3, 10], giftPerLevel: 5 },
  zoomies: { everyMs: [1000, 2000], lastsMs: 50, reward: 4 },
};
const rng = seededRandom(7);
const pig = (cardId: string, need: HerdPig['need'], needAt = 0, friendship = 0): HerdPig => ({
  cardId,
  need,
  needAt,
  friendship,
});

describe('joinHerd', () => {
  it('adds newcomers in order, each wanting pets', () => {
    expect(joinHerd([], ['a', 'b'], rules, 50)).toEqual([pig('a', 'pets', 50), pig('b', 'pets', 50)]);
  });

  it('skips guinea pigs already in the pen and stops when it is full', () => {
    const herd = [pig('a', null)];
    const next = joinHerd(herd, ['a', 'b', 'b', 'c', 'd'], rules, 0);
    expect(next.map((p) => p.cardId)).toEqual(['a', 'b', 'c']);
    expect(herd).toHaveLength(1);
  });
});

describe('settleHerd', () => {
  it('gives a need to each content guinea pig whose time has come', () => {
    const herd = [pig('a', null, 100), pig('b', null, 300), pig('c', 'carrot')];
    const next = settleHerd(herd, rules, 100, rng);
    expect(next[0].need).not.toBeNull();
    expect(next[1]).toBe(herd[1]);
    expect(next[2]).toBe(herd[2]);
  });

  it('asks for pets or a veggie, both often', () => {
    const needs = new Set<string>();
    for (let seed = 0; seed < 60; seed++) needs.add(settleHerd([pig('a', null)], rules, 0, seededRandom(seed))[0].need ?? '');
    expect([...needs].sort()).toEqual(['carrot', 'lettuce', 'pepper', 'pets']);
  });

  it('returns the same herd when nothing changed', () => {
    const herd = [pig('a', null, 300)];
    expect(settleHerd(herd, rules, 200, rng)).toBe(herd);
  });

  it('restarts a wait the clock going back left too far ahead', () => {
    const [settled] = settleHerd([pig('a', null, 10_000)], rules, 1000, rng);
    expect(settled.need).toBeNull();
    expect(settled.needAt).toBeGreaterThanOrEqual(1100);
    expect(settled.needAt).toBeLessThanOrEqual(1200);
  });
});

describe('meetNeed', () => {
  it('meets the need it wanted and schedules the next one', () => {
    const herd = [pig('a', 'lettuce'), pig('b', null, 500)];
    const met = meetNeed(herd, 'a', 'lettuce', rules, 1000, rng);
    if (met?.kind !== 'met') throw new Error('expected the need met');
    expect(met.need).toBe('lettuce');
    expect(met.herd[0].need).toBeNull();
    expect(met.herd[0].needAt).toBeGreaterThanOrEqual(1100);
    expect(met.herd[0].needAt).toBeLessThanOrEqual(1200);
    expect(met.herd[1]).toBe(herd[1]);
  });

  it('refuses the wrong veggie, or pets when hungry', () => {
    const herd = [pig('a', 'carrot')];
    expect(meetNeed(herd, 'a', 'pepper', rules, 0, rng)).toEqual({ kind: 'refused', wanted: 'carrot' });
    expect(meetNeed(herd, 'a', 'pets', rules, 0, rng)).toEqual({ kind: 'refused', wanted: 'carrot' });
  });

  it('returns null for a content guinea pig or one not in the pen', () => {
    const herd = [pig('a', null, 500)];
    expect(meetNeed(herd, 'a', 'pets', rules, 0, rng)).toBeNull();
    expect(meetNeed(herd, 'nobody', 'pets', rules, 0, rng)).toBeNull();
  });
});

describe('friendship', () => {
  it('counts levels reached', () => {
    expect([0, 2, 3, 9, 10, 99].map((p) => friendshipLevel(p, rules.friendship))).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('reports a level-up only when one happens', () => {
    const herd = [pig('a', null, 0, 2), pig('b', null)];
    const first = befriend(herd, 'a', 1, rules.friendship);
    expect(first.levelUp).toBe(1);
    expect(first.herd[0].friendship).toBe(3);
    expect(first.herd[1]).toBe(herd[1]);
    expect(befriend(first.herd, 'a', 1, rules.friendship).levelUp).toBeNull();
  });
});

describe('zoomies', () => {
  const herd = [pig('a', null, 9999), pig('b', null, 9999)];

  it('start when due, for a while, and schedule the next ones', () => {
    const z = settleZoomies(NO_ZOOMIES, herd, rules, 0, rng);
    expect(herd.map((p) => p.cardId)).toContain(z.current?.cardId);
    expect(z.current?.until).toBe(50);
    expect(z.nextAt).toBeGreaterThanOrEqual(1050);
    expect(z.nextAt).toBeLessThanOrEqual(2050);
  });

  it('end when time is up, and need a herd to start', () => {
    const zooming = { current: { cardId: 'a', until: 50 }, nextAt: 1500 };
    expect(settleZoomies(zooming, herd, rules, 51, rng).current).toBeNull();
    expect(settleZoomies(NO_ZOOMIES, [], rules, 0, rng)).toBe(NO_ZOOMIES);
    expect(settleZoomies(zooming, herd, rules, 20, rng)).toBe(zooming);
  });

  it('restart a wait the clock going back left too far ahead', () => {
    const z = settleZoomies({ current: null, nextAt: 100_000 }, herd, rules, 0, rng);
    expect(z.current).toBeNull();
    expect(z.nextAt).toBeLessThanOrEqual(2000);
  });

  it('can be caught only while they last', () => {
    const zooming = { current: { cardId: 'a', until: 50 }, nextAt: 1500 };
    expect(catchZoomies(zooming, 'a', 40)).toEqual({ current: null, nextAt: 1500 });
    expect(catchZoomies(zooming, 'b', 40)).toBeNull();
    expect(catchZoomies(zooming, 'a', 51)).toBeNull();
  });
});

describe('next times', () => {
  it('finds the soonest wait among content guinea pigs', () => {
    expect(nextNeedAt([pig('a', null, 500), pig('b', null, 300), pig('c', 'pets')])).toBe(300);
    expect(nextNeedAt([pig('a', 'pets')])).toBeNull();
  });

  it('includes zoomies starting or ending', () => {
    const herd = [pig('a', null, 500)];
    expect(nextHerdChangeAt(herd, { current: null, nextAt: 200 })).toBe(200);
    expect(nextHerdChangeAt(herd, { current: { cardId: 'a', until: 80 }, nextAt: 900 })).toBe(80);
    expect(nextHerdChangeAt([], { current: null, nextAt: 200 })).toBeNull();
  });
});
