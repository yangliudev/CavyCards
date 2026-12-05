/*
 * Treats: what extra packs cost, on top of the free ones from the timer. The
 * herd earns them (herd.ts), and so do daily goals and the show.
 */

export interface TreatRules {
  /** What one extra pack costs. */
  packPrice: number;
  /** What a new game starts with. */
  starting: number;
}

/** The local calendar day of a time, as "YYYY-MM-DD". Days start at local midnight. */
export function dayKey(now: number): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
