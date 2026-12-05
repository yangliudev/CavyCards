import type { Rarity } from '@/features/cards/types';

import { cardsByRarity, RARITIES, type CardSet } from '../card-set';
import { drawPack, NO_PACKS_YET, slotOdds, type PackRules, type PacksSince } from '../draw-pack';
import { packOdds } from '../odds';
import { seededRandom, type Rng } from '../random';
import { PACK_RULES as GAME_PACK_RULES } from '../rules';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

const set = PLACEHOLDER_SET;
/** The game's pack rules with lucky packs left out; lucky packs have their own tests. */
const PACK_RULES: PackRules = { ...GAME_PACK_RULES, lucky: undefined };
/** Always the first rarity with any weight: the commonest a slot can give. */
const unlucky: Rng = () => 0;
/** Always the last rarity with any weight: the rarest a slot can give. */
const lucky: Rng = () => 0.999999;

function openMany(rules: PackRules, count: number, rng: Rng) {
  let packsSince: PacksSince = NO_PACKS_YET;
  return Array.from({ length: count }, () => {
    const draw = drawPack(set, rules, packsSince, rng);
    packsSince = draw.packsSince;
    return draw;
  });
}

const bestRarity = (draw: { cards: { rarity: Rarity }[] }) => Math.max(...draw.cards.map((c) => c.rarity));

describe('drawPack', () => {
  it('draws one card per slot, all from the set', () => {
    const draw = drawPack(set, PACK_RULES, NO_PACKS_YET, seededRandom(1));
    expect(draw.cards).toHaveLength(PACK_RULES.slots.length);
    for (const card of draw.cards) expect(set.cards).toContain(card);
  });

  it('never draws a rarity its slot gives no weight, even when a guarantee fires', () => {
    for (const draw of openMany(PACK_RULES, 2000, seededRandom(2))) {
      draw.cards.forEach((card, slot) => {
        expect(PACK_RULES.slots[slot][card.rarity]).toBeGreaterThan(0);
      });
    }
  });

  it('draws rarities at the published odds', () => {
    const rules: PackRules = { ...PACK_RULES, guarantees: [] };
    const packs = 20000;
    const counts = rules.slots.map(() => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }) as Record<Rarity, number>);
    for (const draw of openMany(rules, packs, seededRandom(3))) {
      draw.cards.forEach((card, slot) => counts[slot][card.rarity]++);
    }
    packOdds(set, rules).forEach((odds, slot) => {
      for (const r of RARITIES) expect(Math.abs(counts[slot][r] / packs - odds[r])).toBeLessThan(0.015);
    });
  });

  it('forces a rare onto the last card when a run would end without one', () => {
    const rules: PackRules = { ...PACK_RULES, guarantees: [{ minRarity: 3, withinPacks: 3 }] };
    const draws = openMany(rules, 6, unlucky);
    expect(draws.map((d) => d.guaranteed)).toEqual([null, null, 3, null, null, 3]);
    expect(draws.map(bestRarity)).toEqual([2, 2, 3, 2, 2, 3]);
    expect(draws[2].cards[4].rarity).toBe(3);
  });

  it('fires the rarer guarantee when two are due on the same pack', () => {
    const rules: PackRules = {
      ...PACK_RULES,
      guarantees: [
        { minRarity: 3, withinPacks: 2 },
        { minRarity: 4, withinPacks: 4 },
      ],
    };
    const draws = openMany(rules, 4, unlucky);
    expect(draws.map((d) => d.guaranteed)).toEqual([null, 3, null, 4]);
    expect(draws[3].cards[4].rarity).toBe(4);
  });

  it('guarantees a full-art card within its run of packs', () => {
    const withinPacks = PACK_RULES.guarantees.find((g) => g.minRarity === 5)?.withinPacks ?? 0;
    const draws = openMany(PACK_RULES, withinPacks, unlucky);
    expect(draws.slice(0, -1).every((d) => bestRarity(d) < 5)).toBe(true);
    expect(draws.at(-1)?.guaranteed).toBe(5);
    expect(draws.at(-1)?.cards[4].rarity).toBe(5);
  });

  it('counts packs since each rarity, and a natural pull resets the count', () => {
    const rules: PackRules = { ...PACK_RULES, guarantees: [] };
    const before: PacksSince = { 1: 0, 2: 0, 3: 2, 4: 7, 5: 20 };
    expect(drawPack(set, rules, before, unlucky).packsSince).toEqual({ 1: 0, 2: 0, 3: 3, 4: 8, 5: 21 });
    expect(drawPack(set, rules, before, lucky).packsSince).toEqual({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
  });

  it('leaves out rarities the set has no cards of', () => {
    const noHolos: CardSet = { ...set, cards: set.cards.filter((c) => c.rarity < 4) };
    const draw = drawPack(noHolos, PACK_RULES, NO_PACKS_YET, lucky);
    expect(bestRarity(draw)).toBe(3);
    // The last slot's 50:36 split between rarities 2 and 3 scales up to fill the missing 14.
    expect(slotOdds(cardsByRarity(noHolos), PACK_RULES.slots[4])[3]).toBeCloseTo(36 / 86);
  });

  it("skips a guarantee the set can't meet", () => {
    const noHolos: CardSet = { ...set, cards: set.cards.filter((c) => c.rarity < 4) };
    const rules: PackRules = { ...PACK_RULES, guarantees: [{ minRarity: 4, withinPacks: 1 }] };
    expect(drawPack(noHolos, rules, NO_PACKS_YET, unlucky).guaranteed).toBeNull();
  });

  it('weights guaranteed rarities equally if the last slot never gives them', () => {
    const rules: PackRules = {
      slots: [{ 1: 1, 2: 0, 3: 0, 4: 0, 5: 0 }],
      guarantees: [{ minRarity: 3, withinPacks: 1 }],
    };
    expect(drawPack(set, rules, NO_PACKS_YET, unlucky).cards[0].rarity).toBe(3);
    expect(drawPack(set, rules, NO_PACKS_YET, lucky).cards[0].rarity).toBe(5);
  });

  it('throws if a slot can draw nothing from the set', () => {
    const holosOnly: CardSet = { ...set, cards: set.cards.filter((c) => c.rarity === 4) };
    const rules: PackRules = { slots: [{ 1: 1, 2: 0, 3: 0, 4: 0, 5: 0 }], guarantees: [] };
    expect(() => drawPack(holosOnly, rules, NO_PACKS_YET, unlucky)).toThrow(/Slot 1/);
  });

  describe('lucky packs', () => {
    const luckyRules: PackRules = {
      ...PACK_RULES,
      guarantees: [],
      lucky: { chance: 0.5, slots: PACK_RULES.slots.map(() => ({ 1: 0, 2: 0, 3: 0, 4: 1, 5: 0 })) },
    };

    it('draw every slot from the lucky odds', () => {
      // The first number decides luck: below the chance is lucky.
      const values = [0.1, ...Array<number>(10).fill(0.5)];
      const rng: Rng = () => values.shift() ?? 0.5;
      const draw = drawPack(set, luckyRules, NO_PACKS_YET, rng);
      expect(draw.lucky).toBe(true);
      expect(draw.cards.every((c) => c.rarity === 4)).toBe(true);
    });

    it('come at their chance', () => {
      const draws = openMany(luckyRules, 2000, seededRandom(9));
      const share = draws.filter((d) => d.lucky).length / draws.length;
      expect(share).toBeGreaterThan(0.45);
      expect(share).toBeLessThan(0.55);
    });

    it('never happen without lucky rules', () => {
      expect(openMany(PACK_RULES, 200, seededRandom(3)).some((d) => d.lucky)).toBe(false);
    });
  });
});
