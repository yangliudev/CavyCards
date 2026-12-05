import { type Rng } from './random';
import { dayKey } from './treats';

/*
 * Daily goals: a few small things to do each day, each paying treats when
 * claimed, plus a bonus for claiming them all. They change at local midnight.
 */

export type GoalKind = 'feed' | 'pet' | 'zoomies' | 'collect' | 'open' | 'newCard' | 'breed' | 'show';

export interface GoalDef {
  kind: GoalKind;
  /** How many times to do it. */
  target: number;
}

export interface GoalRules {
  perDay: number;
  /** Treats for claiming one goal. */
  reward: number;
  /** Extra treats for claiming all of the day's goals. */
  bonus: number;
  /** What a day's goals are picked from. */
  pool: readonly GoalDef[];
}

export interface DailyGoals {
  /** The local day these are for, "2026-12-04". Empty before the first day. */
  day: string;
  kinds: GoalKind[];
  progress: Partial<Record<GoalKind, number>>;
  claimed: GoalKind[];
  bonusClaimed: boolean;
}

export const NO_GOALS: DailyGoals = { day: '', kinds: [], progress: {}, claimed: [], bonusClaimed: false };

export function goalTarget(rules: GoalRules, kind: GoalKind): number {
  return rules.pool.find((g) => g.kind === kind)?.target ?? 1;
}

/**
 * The day's goals: the same object if they're already today's, otherwise a
 * fresh set picked at random from the goals the player can do right now.
 */
export function rollGoals(
  goals: DailyGoals,
  rules: GoalRules,
  now: number,
  canDo: (kind: GoalKind) => boolean,
  rng: Rng,
): DailyGoals {
  const day = dayKey(now);
  if (goals.day === day) return goals;
  const options = rules.pool.map((g) => g.kind).filter(canDo);
  const kinds: GoalKind[] = [];
  while (kinds.length < rules.perDay && options.length > 0) {
    const [picked] = options.splice(Math.floor(rng() * options.length), 1);
    kinds.push(picked);
  }
  return { day, kinds, progress: {}, claimed: [], bonusClaimed: false };
}

/** Counts progress toward one of today's goals. Unchanged if it isn't one, or the goals aren't today's. */
export function recordGoal(goals: DailyGoals, kind: GoalKind, amount: number, now: number): DailyGoals {
  if (amount <= 0 || goals.day !== dayKey(now) || !goals.kinds.includes(kind)) return goals;
  return { ...goals, progress: { ...goals.progress, [kind]: (goals.progress[kind] ?? 0) + amount } };
}

export function goalDone(goals: DailyGoals, rules: GoalRules, kind: GoalKind): boolean {
  return (goals.progress[kind] ?? 0) >= goalTarget(rules, kind);
}

/** Goals done but not yet claimed, plus the bonus if it's ready. For a "something to claim" dot. */
export function claimableCount(goals: DailyGoals, rules: GoalRules, now: number): number {
  if (goals.day !== dayKey(now)) return 0;
  const ready = goals.kinds.filter((k) => goalDone(goals, rules, k) && !goals.claimed.includes(k)).length;
  return ready + (bonusReady(goals) ? 1 : 0);
}

function bonusReady(goals: DailyGoals): boolean {
  return goals.kinds.length > 0 && goals.claimed.length === goals.kinds.length && !goals.bonusClaimed;
}

/** Claims a finished goal's treats. Returns null if it isn't today's, isn't finished or was claimed. */
export function claimGoal(
  goals: DailyGoals,
  rules: GoalRules,
  kind: GoalKind,
  now: number,
): { goals: DailyGoals; treats: number } | null {
  if (goals.day !== dayKey(now) || !goals.kinds.includes(kind)) return null;
  if (!goalDone(goals, rules, kind) || goals.claimed.includes(kind)) return null;
  return { goals: { ...goals, claimed: [...goals.claimed, kind] }, treats: rules.reward };
}

/** Claims the bonus for claiming every goal today. Returns null if it isn't ready. */
export function claimBonus(goals: DailyGoals, rules: GoalRules, now: number): { goals: DailyGoals; treats: number } | null {
  if (goals.day !== dayKey(now) || !bonusReady(goals)) return null;
  return { goals: { ...goals, bonusClaimed: true }, treats: rules.bonus };
}
