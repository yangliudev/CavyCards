import { pigIn, pigsOf } from '../card-set';
import { seededRandom } from '../random';
import { GAME_RULES, SHOW_RULES } from '../rules';
import { classesFor, fitsClass, judge, placeAmong, prizeFor, remarkFor, showClass, showOfDay } from '../show';

const set = GAME_RULES.set;
const card = (id: string) => {
  const found = pigIn(set, id);
  if (!found) throw new Error(`no guinea pig ${id}`);
  return found;
};
const dutch = showClass('dutch')!;

describe('show classes', () => {
  it('fit by hair type or pattern', () => {
    expect(fitsClass(card('oreo'), dutch)).toBe(true);
    expect(fitsClass(card('biscuit'), dutch)).toBe(false);
    expect(fitsClass(card('biscuit'), showClass('smooth')!)).toBe(true);
  });

  it('only come up when the set has a guinea pig for them', () => {
    expect(classesFor(set).every((cls) => pigsOf(set).some((c) => fitsClass(c, cls)))).toBe(true);
    expect(classesFor({ ...set, cards: [card('oreo')] }).map((c) => c.id)).toEqual(['smooth', 'dutch']);
  });
});

describe('showOfDay', () => {
  it('is the same all day and changes between days', () => {
    expect(showOfDay('2026-12-04', set, SHOW_RULES)).toEqual(showOfDay('2026-12-04', set, SHOW_RULES));
    const days = new Set(Array.from({ length: 10 }, (_, i) => JSON.stringify(showOfDay(`2026-12-${10 + i}`, set, SHOW_RULES))));
    expect(days.size).toBeGreaterThan(1);
  });

  it('has distinct rivals with guinea pigs, scoring within range', () => {
    const { rivals } = showOfDay('2026-12-04', set, SHOW_RULES);
    expect(rivals.every((r) => pigIn(set, r.cardId))).toBe(true);
    expect(rivals).toHaveLength(SHOW_RULES.rivals);
    expect(new Set(rivals.map((r) => r.exhibitor)).size).toBe(rivals.length);
    for (const r of rivals) {
      expect(r.score).toBeGreaterThanOrEqual(SHOW_RULES.rivalScore[0]);
      expect(r.score).toBeLessThanOrEqual(SHOW_RULES.rivalScore[1]);
    }
  });
});

describe('judging', () => {
  it('adds class, rarity, happiness and luck', () => {
    const score = judge(card('waffles'), true, dutch, SHOW_RULES, () => 0.5);
    expect(score).toEqual({
      inClass: true,
      classPoints: SHOW_RULES.inClass,
      rarityPoints: 3 * SHOW_RULES.perPip,
      carePoints: SHOW_RULES.happyBonus,
      luckPoints: Math.round(0.5 * SHOW_RULES.luck),
      total: SHOW_RULES.inClass + 3 * SHOW_RULES.perPip + SHOW_RULES.happyBonus + Math.round(0.5 * SHOW_RULES.luck),
    });
    const plain = judge(card('biscuit'), false, dutch, SHOW_RULES, () => 0);
    expect(plain.classPoints).toBe(SHOW_RULES.outOfClass);
    expect(plain.carePoints).toBe(0);
  });

  it('places among the rivals, ties going to the player', () => {
    const rivals = [80, 70, 60].map((score, i) => ({ exhibitor: `r${i}`, cardId: 'oreo', score }));
    expect(placeAmong(90, rivals)).toBe(1);
    expect(placeAmong(70, rivals)).toBe(2);
    expect(placeAmong(10, rivals)).toBe(4);
  });

  it('pays prizes by place', () => {
    expect([1, 2, 3, 4, 7].map((p) => prizeFor(p, SHOW_RULES))).toEqual([12, 8, 5, 3, 3]);
  });

  it('writes a remark about the coat, temperament and the day', () => {
    const score = judge(card('oreo'), true, dutch, SHOW_RULES, seededRandom(1));
    const remark = remarkFor(card('oreo'), score, dutch, seededRandom(1));
    expect(remark).toMatch(/^A lovely Dutch/);
    expect(remark).toContain('well loved');
    const off = remarkFor(card('biscuit'), judge(card('biscuit'), false, dutch, SHOW_RULES, seededRandom(2)), dutch, seededRandom(2));
    expect(off).toMatch(/^Not quite a dutch entry/);
  });
});
