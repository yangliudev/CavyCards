import { countTap, NO_TAPS, TAP_GAP_MS, TAPS_NEEDED, type Taps } from '../secret-taps';

/** Taps at each of `times`, returning which taps completed a row. */
function tapAt(times: readonly number[], start: Taps = NO_TAPS): boolean[] {
  let taps = start;
  return times.map((now) => {
    const result = countTap(taps, now);
    taps = result.taps;
    return result.done;
  });
}

const quick = (n: number, from = 10_000) => Array.from({ length: n }, (_, i) => from + i * 300);

describe('countTap', () => {
  it('finishes on the seventh quick tap in a row', () => {
    const done = tapAt(quick(TAPS_NEEDED));
    expect(done).toEqual([false, false, false, false, false, false, true]);
  });

  it('starts again after a pause', () => {
    const times = [...quick(TAPS_NEEDED - 1), 10_000 + 5 * 300 + TAP_GAP_MS + 1, ...quick(TAPS_NEEDED - 1, 20_000)];
    expect(tapAt(times).some(Boolean)).toBe(false);
  });

  it('counts a tap exactly at the longest pause as in a row', () => {
    const times = Array.from({ length: TAPS_NEEDED }, (_, i) => 10_000 + i * TAP_GAP_MS);
    expect(tapAt(times).at(-1)).toBe(true);
  });

  it('needs a whole new row after finishing one', () => {
    const done = tapAt(quick(TAPS_NEEDED * 2));
    expect(done.filter(Boolean)).toHaveLength(2);
    expect(done.indexOf(true, TAPS_NEEDED)).toBe(TAPS_NEEDED * 2 - 1);
  });

  it('treats the very first tap as the start of a row', () => {
    expect(countTap(NO_TAPS, 5)).toEqual({ taps: { count: 1, at: 5 }, done: false });
  });
});
