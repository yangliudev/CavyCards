/*
 * Treats: what packs cost. The herd earns them (herd.ts), up to a daily cap,
 * so the set still takes weeks and there's a reason to come back each day.
 */

export interface TreatRules {
  /** What one pack costs. */
  packPrice: number;
  /** What a new game starts with, so the first packs open straight away. */
  starting: number;
  /** The most treats a player can earn in one day. */
  dailyCap: number;
}

/** Treats earned on one day, so the cap can be checked. */
export interface TreatsToday {
  /** Local date, "2026-12-04". Empty in a new game. */
  day: string;
  earned: number;
}

export const NONE_TODAY: TreatsToday = { day: '', earned: 0 };

/** The local calendar day of a time, as "YYYY-MM-DD". Days start at local midnight. */
export function dayKey(now: number): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Treats earned so far today: the tally restarts each day. */
export function earnedToday(today: TreatsToday, now: number): number {
  return today.day === dayKey(now) ? today.earned : 0;
}

/**
 * Earns up to `amount` treats, as far as today's cap allows. Returns how many
 * were actually earned (0 once the cap is reached) and the new tally.
 */
export function earn(
  today: TreatsToday,
  rules: TreatRules,
  amount: number,
  now: number,
): { earned: number; today: TreatsToday } {
  const soFar = earnedToday(today, now);
  const earned = Math.max(0, Math.min(amount, rules.dailyCap - soFar));
  return { earned, today: { day: dayKey(now), earned: soFar + earned } };
}
