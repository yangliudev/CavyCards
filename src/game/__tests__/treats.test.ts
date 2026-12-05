import { dayKey, earn, earnedToday, NONE_TODAY, type TreatRules } from '../treats';

const rules: TreatRules = { packPrice: 10, starting: 20, dailyCap: 30 };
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

describe('earn', () => {
  it('counts what was earned today', () => {
    const first = earn(NONE_TODAY, rules, 3, at(4, 9));
    expect(first.earned).toBe(3);
    const second = earn(first.today, rules, 2, at(4, 10));
    expect(second.earned).toBe(2);
    expect(earnedToday(second.today, at(4, 11))).toBe(5);
  });

  it('stops at the daily cap', () => {
    const nearly = { day: dayKey(at(4, 9)), earned: 29 };
    const last = earn(nearly, rules, 3, at(4, 9));
    expect(last.earned).toBe(1);
    expect(last.today.earned).toBe(30);
    expect(earn(last.today, rules, 3, at(4, 10)).earned).toBe(0);
  });

  it('starts again the next day', () => {
    const capped = { day: dayKey(at(4, 9)), earned: 30 };
    expect(earnedToday(capped, at(5, 8))).toBe(0);
    const next = earn(capped, rules, 3, at(5, 8));
    expect(next.earned).toBe(3);
    expect(next.today).toEqual({ day: dayKey(at(5, 8)), earned: 3 });
  });
});
