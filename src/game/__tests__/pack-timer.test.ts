import { fullTimer, nextPackAt, packsReady, takePack, type PackTimer } from '../pack-timer';

const rules = { intervalMs: 100, maxStored: 2 };

function take(timer: PackTimer, now: number): PackTimer {
  const next = takePack(timer, rules, now);
  if (!next) throw new Error(`no pack ready at ${now}`);
  return next;
}

describe('pack timer', () => {
  it('starts full, with nothing being earned', () => {
    const timer = fullTimer(rules, 0);
    expect(packsReady(timer, rules, 0)).toBe(2);
    expect(nextPackAt(timer, rules, 0)).toBeNull();
  });

  it('earns a pack one interval after one is spent', () => {
    const timer = take(fullTimer(rules, 0), 0);
    expect(packsReady(timer, rules, 0)).toBe(1);
    expect(nextPackAt(timer, rules, 0)).toBe(100);
    expect(packsReady(timer, rules, 99)).toBe(1);
    expect(packsReady(timer, rules, 100)).toBe(2);
  });

  it('returns null when no pack is ready', () => {
    const empty = take(take(fullTimer(rules, 0), 0), 10);
    expect(packsReady(empty, rules, 10)).toBe(0);
    expect(takePack(empty, rules, 10)).toBeNull();
  });

  it('keeps progress toward the next pack when one is spent mid-way', () => {
    const empty = take(take(fullTimer(rules, 0), 0), 0);
    // At 150 one pack is ready and the next is half earned.
    const timer = take(empty, 150);
    expect(packsReady(timer, rules, 150)).toBe(0);
    expect(nextPackAt(timer, rules, 150)).toBe(200);
  });

  it('stops at the cap, and time spent full does not count', () => {
    const empty = take(take(fullTimer(rules, 0), 0), 0);
    expect(packsReady(empty, rules, 10_000)).toBe(2);
    const timer = take(empty, 10_000);
    expect(nextPackAt(timer, rules, 10_000)).toBe(10_100);
  });

  it('restarts the pack being earned if the clock goes back', () => {
    const timer: PackTimer = { stored: 0, since: 1000 };
    expect(packsReady(timer, rules, 500)).toBe(0);
    expect(nextPackAt(timer, rules, 500)).toBe(600);
  });

  it('keeps packs above the cap that were granted another way', () => {
    const timer: PackTimer = { stored: 5, since: 0 };
    expect(packsReady(timer, rules, 1000)).toBe(5);
    expect(packsReady(take(timer, 1000), rules, 1000)).toBe(4);
  });
});
