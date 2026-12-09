import { newGame, type GameState } from '../game-state';
import { accrue, earningsCapacity, type HerdPig } from '../herd';
import { herdFullAt, outsideQuietHours, remindersFor, type QuietHours } from '../reminders';
import { GAME_RULES, type GameRules } from '../rules';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

const HOUR = 3_600_000;
const rules: GameRules = { ...GAME_RULES, set: PLACEHOLDER_SET };
const [biscuit] = rules.set.cards;
/** No quiet hours, so times come out exact. */
const NEVER_QUIET: QuietHours = { start: 24, end: 0 };
const START = new Date(2026, 0, 5, 10, 0).getTime();

function pig(cardId: string, happyUntil = 0): HerdPig {
  return { cardId, need: null, needAt: START + 100 * HOUR, happyUntil, grown: 0 };
}

/** A game with both free packs spent at START and nobody in the herd. */
function packsSpent(): GameState {
  return { ...newGame(rules, START), packTimer: { stored: 0, since: START } };
}

describe('quiet hours', () => {
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 0, day, hour, minute).getTime();

  it('leaves daytime alone', () => {
    expect(outsideQuietHours(at(5, 14, 30))).toBe(at(5, 14, 30));
    expect(outsideQuietHours(at(5, 9))).toBe(at(5, 9));
  });

  it('moves the evening to the next morning', () => {
    expect(outsideQuietHours(at(5, 20))).toBe(at(6, 9));
    expect(outsideQuietHours(at(5, 23, 45))).toBe(at(6, 9));
  });

  it('moves the small hours to the same morning', () => {
    expect(outsideQuietHours(at(6, 3, 10))).toBe(at(6, 9));
  });
});

describe('free pack reminders', () => {
  it('has none while the free packs are full', () => {
    expect(remindersFor(newGame(rules, START), rules, START, NEVER_QUIET)).toEqual([]);
  });

  it('comes when the next free pack is ready', () => {
    const [reminder] = remindersFor(packsSpent(), rules, START, NEVER_QUIET);
    expect(reminder.id).toBe('free-pack');
    expect(reminder.at).toBe(START + rules.timer.intervalMs);
  });

  it('with one pack waiting, comes when the free packs are full', () => {
    const state = { ...packsSpent(), packTimer: { stored: 1, since: START } };
    const [reminder] = remindersFor(state, rules, START, NEVER_QUIET);
    expect(reminder.at).toBe(START + (rules.timer.maxStored - 1) * rules.timer.intervalMs);
  });

  it('waits for the morning', () => {
    const evening = new Date(2026, 0, 5, 19, 0).getTime();
    const state = { ...newGame(rules, evening), packTimer: { stored: 0, since: evening } };
    // Due at 7 in the morning, 12 hours on: quiet until 9.
    const [reminder] = remindersFor(state, rules, evening);
    expect(reminder.at).toBe(new Date(2026, 0, 6, 9, 0).getTime());
  });

  it('skips one due within a minute', () => {
    const now = START + rules.timer.intervalMs - 30_000;
    expect(remindersFor(packsSpent(), rules, now, NEVER_QUIET)).toEqual([]);
  });
});

describe('herd reminders', () => {
  function withHerd(herd: HerdPig[], waiting = 0): GameState {
    return {
      ...newGame(rules, START),
      collection: { [biscuit.id]: 1 },
      herd,
      earnings: { waiting, at: START },
    };
  }

  it('finds when the coins fill up, to the second', () => {
    const state = withHerd([pig(biscuit.id)]);
    const at = herdFullAt(state, rules, START);
    expect(at).not.toBeNull();
    const capacity = earningsCapacity(state.herd, state.pen, rules.set, rules.herd);
    const waiting = (time: number) => accrue(state.herd, state.earnings, state.pen, rules.set, rules.herd, time).earnings.waiting;
    expect(waiting(at!)).toBeGreaterThanOrEqual(capacity - 1e-9);
    expect(waiting(at! - 2000)).toBeLessThan(capacity);
    // A bare pen and nobody happy: exactly the time the pen stores.
    expect(Math.abs(at! - (START + rules.herd.earning.storeMs))).toBeLessThanOrEqual(1000);
  });

  it('fills sooner while guinea pigs are happy', () => {
    const plain = herdFullAt(withHerd([pig(biscuit.id)]), rules, START)!;
    const happy = herdFullAt(withHerd([pig(biscuit.id, START + 2 * HOUR)]), rules, START)!;
    expect(happy).toBeLessThan(plain);
  });

  it('has none for an empty herd or coins already full', () => {
    expect(herdFullAt(withHerd([]), rules, START)).toBeNull();
    const state = withHerd([pig(biscuit.id)]);
    const capacity = earningsCapacity(state.herd, state.pen, rules.set, rules.herd);
    expect(herdFullAt(withHerd([pig(biscuit.id)], capacity), rules, START)).toBeNull();
  });

  it('lists both reminders, soonest first', () => {
    const state = { ...withHerd([pig(biscuit.id)]), packTimer: { stored: 0, since: START } };
    const reminders = remindersFor(state, rules, START, NEVER_QUIET);
    expect(reminders.map((r) => r.id)).toEqual(['herd-full', 'free-pack']);
  });
});
