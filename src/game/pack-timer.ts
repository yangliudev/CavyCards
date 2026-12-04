/*
 * Free packs on a timer, worked out from saved timestamps whenever it's
 * asked, so nothing has to run while the app is closed.
 *
 * Times are epoch milliseconds (Date.now()), which don't care about time
 * zones. Moving the device clock forward gives packs early; offline, nothing
 * can stop that. Version 2 moves pack openings to the server.
 */

export interface PackTimerRules {
  /** Time to earn one free pack. */
  intervalMs: number;
  /** Free packs that can pile up while the player is away. */
  maxStored: number;
}

export interface PackTimer {
  /** Packs ready as of `since`. Can exceed maxStored if packs were granted another way. */
  stored: number;
  /** When the pack now being earned started. While full, the time it was last read. */
  since: number;
}

/** A timer with every free pack ready, as for a new player. */
export function fullTimer(rules: PackTimerRules, now: number): PackTimer {
  return { stored: rules.maxStored, since: now };
}

/** The timer with the packs earned up to `now` added in. */
export function settle(timer: PackTimer, rules: PackTimerRules, now: number): PackTimer {
  // The clock went back: start the pack being earned again from now rather
  // than make the player wait out the gap.
  if (now < timer.since) return { stored: timer.stored, since: now };
  // Full: no time banks toward the next pack.
  if (timer.stored >= rules.maxStored) return { stored: timer.stored, since: now };

  const earned = Math.floor((now - timer.since) / rules.intervalMs);
  if (timer.stored + earned >= rules.maxStored) return { stored: rules.maxStored, since: now };
  return { stored: timer.stored + earned, since: timer.since + earned * rules.intervalMs };
}

/** Packs ready to open now. */
export function packsReady(timer: PackTimer, rules: PackTimerRules, now: number): number {
  return settle(timer, rules, now).stored;
}

/** When the next free pack will be ready, or null if the timer is full. */
export function nextPackAt(timer: PackTimer, rules: PackTimerRules, now: number): number | null {
  const settled = settle(timer, rules, now);
  return settled.stored >= rules.maxStored ? null : settled.since + rules.intervalMs;
}

/** The timer after spending one pack, or null if none is ready. */
export function takePack(timer: PackTimer, rules: PackTimerRules, now: number): PackTimer | null {
  const settled = settle(timer, rules, now);
  if (settled.stored < 1) return null;
  // If it was full, `since` is now, so earning the next pack starts now.
  return { stored: settled.stored - 1, since: settled.since };
}
