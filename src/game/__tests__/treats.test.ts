import { dayKey } from '../treats';

// Local times, so the tests pass in any time zone.
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();

describe('dayKey', () => {
  it('names the local day, padded', () => {
    expect(dayKey(at(4, 9))).toBe('2026-12-04');
    expect(dayKey(new Date(2027, 0, 9, 12).getTime())).toBe('2027-01-09');
  });

  it('changes at local midnight', () => {
    expect(dayKey(at(4, 23, 59))).not.toBe(dayKey(at(5, 0, 1)));
    expect(dayKey(at(5, 0, 1))).toBe(dayKey(at(5, 23, 59)));
  });
});
