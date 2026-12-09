import type { GameState } from './game-state';
import { accrue, earningsCapacity } from './herd';
import { settle as settleTimer } from './pack-timer';
import type { GameRules } from './rules';

/*
 * Reminders the player can opt into: when a free pack is ready, and when the
 * herd's coins are full (it stops earning until they're collected). Worked
 * out from the saved game alone, like everything time-based, and scheduled
 * as local notifications on the device. Nothing is sent anywhere.
 *
 * Kids play, so reminders never come at night: one due in the evening or
 * overnight waits for the morning.
 */

export type ReminderId = 'free-pack' | 'herd-full';

export interface Reminder {
  id: ReminderId;
  /** When to show it (epoch ms). */
  at: number;
  title: string;
  body: string;
}

/** Local hours when no reminder is shown: from `start` in the evening until `end` in the morning. */
export interface QuietHours {
  start: number;
  end: number;
}

export const QUIET_HOURS: QuietHours = { start: 20, end: 9 };

/** Reminders closer than this are skipped: the player has only just left. */
const MIN_LEAD_MS = 60 * 1000;

/** `at`, or the end of quiet hours if it falls inside them, in the device's time zone. */
export function outsideQuietHours(at: number, quiet: QuietHours = QUIET_HOURS): number {
  const date = new Date(at);
  const hour = date.getHours();
  if (hour >= quiet.end && hour < quiet.start) return at;
  const morning = new Date(date);
  morning.setHours(quiet.end, 0, 0, 0);
  // In the evening, the quiet hours end tomorrow morning.
  if (hour >= quiet.start) morning.setDate(morning.getDate() + 1);
  return morning.getTime();
}

/** When the next free pack is ready, or when the free packs fill up if one is already waiting. Null if they're full. */
function packReminder(state: GameState, rules: GameRules, now: number): Reminder | null {
  const { maxStored, intervalMs } = rules.timer;
  const timer = settleTimer(state.packTimer, rules.timer, now);
  if (timer.stored >= maxStored) return null;
  if (timer.stored === 0) {
    return {
      id: 'free-pack',
      at: timer.since + intervalMs,
      title: 'A free pack is ready!',
      body: 'Open it to see which guinea pigs are inside.',
    };
  }
  return {
    id: 'free-pack',
    at: timer.since + (maxStored - timer.stored) * intervalMs,
    title: 'Your free packs are ready!',
    body: 'Open one so the next free pack can start coming.',
  };
}

/** When the herd's coins will be full, found by searching the herd's own earning sums. */
export function herdFullAt(state: GameState, rules: GameRules, now: number): number | null {
  const { set, herd: herdRules } = rules;
  const capacity = earningsCapacity(state.herd, state.pen, set, herdRules);
  if (capacity <= 0) return null;
  const waitingAt = (time: number) => accrue(state.herd, state.earnings, state.pen, set, herdRules, time).earnings.waiting;
  const full = (time: number) => waitingAt(time) >= capacity - 1e-9;
  if (full(now)) return null;
  // Even at the slowest (no happy guinea pigs), the pen fills from empty in storeMs.
  let low = now;
  let high = Math.max(now, state.earnings.at) + herdRules.earning.storeMs;
  if (!full(high)) return null;
  // To the second: plenty for a reminder.
  while (high - low > 1000) {
    const middle = Math.floor((low + high) / 2);
    if (full(middle)) high = middle;
    else low = middle;
  }
  return high;
}

function herdReminder(state: GameState, rules: GameRules, now: number): Reminder | null {
  const at = herdFullAt(state, rules, now);
  if (at === null) return null;
  return {
    id: 'herd-full',
    at,
    title: 'Coins to collect!',
    body: 'Your herd has earned all the coins it can hold. Collect them so your guinea pigs keep earning.',
  };
}

/** The reminders to schedule as the player leaves the game, soonest first, outside quiet hours. */
export function remindersFor(state: GameState, rules: GameRules, now: number, quiet: QuietHours = QUIET_HOURS): Reminder[] {
  return [packReminder(state, rules, now), herdReminder(state, rules, now)]
    .filter((r): r is Reminder => r !== null)
    .map((r) => ({ ...r, at: outsideQuietHours(r.at, quiet) }))
    .filter((r) => r.at - now >= MIN_LEAD_MS)
    .sort((a, b) => a.at - b.at);
}
