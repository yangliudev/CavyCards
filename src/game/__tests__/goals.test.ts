import {
  claimableCount,
  claimBonus,
  claimGoal,
  goalDone,
  NO_GOALS,
  recordGoal,
  rollGoals,
  type DailyGoals,
  type GoalRules,
} from '../goals';
import { seededRandom } from '../random';

const rules: GoalRules = {
  perDay: 3,
  reward: 5,
  bonus: 5,
  pool: [
    { kind: 'feed', target: 3 },
    { kind: 'pet', target: 2 },
    { kind: 'open', target: 2 },
    { kind: 'breed', target: 1 },
    { kind: 'show', target: 1 },
  ],
};
const at = (day: number, hour = 9) => new Date(2026, 11, day, hour).getTime();
const all = () => true;

describe('rollGoals', () => {
  it('picks the day’s goals once, from what the player can do', () => {
    const goals = rollGoals(NO_GOALS, rules, at(4), (k) => k !== 'breed', seededRandom(1));
    expect(goals.kinds).toHaveLength(3);
    expect(new Set(goals.kinds).size).toBe(3);
    expect(goals.kinds).not.toContain('breed');
    expect(rollGoals(goals, rules, at(4, 22), all, seededRandom(2))).toBe(goals);
  });

  it('starts fresh the next day', () => {
    const today = rollGoals(NO_GOALS, rules, at(4), all, seededRandom(1));
    const tomorrow = rollGoals({ ...today, progress: { feed: 3 } }, rules, at(5), all, seededRandom(1));
    expect(tomorrow.day).not.toBe(today.day);
    expect(tomorrow.progress).toEqual({});
  });

  it('gives fewer goals when the player can do fewer things', () => {
    expect(rollGoals(NO_GOALS, rules, at(4), (k) => k === 'open', seededRandom(1)).kinds).toEqual(['open']);
  });
});

describe('progress and claiming', () => {
  const goals: DailyGoals = { day: '2026-12-04', kinds: ['feed', 'pet', 'open'], progress: {}, claimed: [], bonusClaimed: false };

  it('counts only today’s goals', () => {
    const fed = recordGoal(goals, 'feed', 2, at(4));
    expect(fed.progress.feed).toBe(2);
    expect(recordGoal(goals, 'breed', 1, at(4))).toBe(goals);
    expect(recordGoal(goals, 'feed', 1, at(5))).toBe(goals);
  });

  it('pays a finished goal once', () => {
    const done = recordGoal(goals, 'pet', 2, at(4));
    expect(goalDone(done, rules, 'pet')).toBe(true);
    expect(claimGoal(goals, rules, 'pet', at(4))).toBeNull();
    const claimed = claimGoal(done, rules, 'pet', at(4));
    expect(claimed?.treats).toBe(5);
    expect(claimGoal(claimed!.goals, rules, 'pet', at(4))).toBeNull();
  });

  it('pays the bonus once every goal is claimed', () => {
    let g = goals;
    g = recordGoal(g, 'feed', 3, at(4));
    g = recordGoal(g, 'pet', 2, at(4));
    g = recordGoal(g, 'open', 2, at(4));
    expect(claimableCount(g, rules, at(4))).toBe(3);
    for (const kind of g.kinds) g = claimGoal(g, rules, kind, at(4))!.goals;
    expect(claimableCount(g, rules, at(4))).toBe(1);
    const bonus = claimBonus(g, rules, at(4));
    expect(bonus?.treats).toBe(5);
    expect(claimBonus(bonus!.goals, rules, at(4))).toBeNull();
    expect(claimableCount(bonus!.goals, rules, at(4))).toBe(0);
  });

  it('pays nothing on another day', () => {
    const done = recordGoal(goals, 'pet', 2, at(4));
    expect(claimGoal(done, rules, 'pet', at(5))).toBeNull();
    expect(claimableCount(done, rules, at(5))).toBe(0);
  });
});
