import { pickOne, pickWeighted, seededRandom } from '../random';

describe('seededRandom', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    const first = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(first);
    expect(first.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it('gives a different sequence for a different seed', () => {
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });
});

describe('pickWeighted', () => {
  it('never picks an item with zero weight', () => {
    const rng = seededRandom(7);
    for (let i = 0; i < 1000; i++) {
      expect(pickWeighted(['a', 'b', 'c'], [1, 0, 1], rng)).not.toBe('b');
    }
  });

  it('picks the first and last positive weights at the ends of the range', () => {
    expect(pickWeighted(['a', 'b', 'c', 'd'], [0, 1, 1, 0], () => 0)).toBe('b');
    expect(pickWeighted(['a', 'b', 'c', 'd'], [0, 1, 1, 0], () => 0.999999)).toBe('c');
  });

  it('throws when no item has a positive weight', () => {
    expect(() => pickWeighted(['a'], [0], () => 0.5)).toThrow();
  });
});

describe('pickOne', () => {
  it('stays in range for any rng value', () => {
    expect(pickOne(['a', 'b'], () => 0)).toBe('a');
    expect(pickOne(['a', 'b'], () => 0.999999)).toBe('b');
  });

  it('throws on an empty list', () => {
    expect(() => pickOne([], () => 0)).toThrow();
  });
});
