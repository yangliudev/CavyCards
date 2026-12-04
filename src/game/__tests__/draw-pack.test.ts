import type { Rarity } from '@/features/cards/types';

import { cardsByRarity, RARITIES, type CardSet } from '../card-set';
import { drawPack, NO_PACKS_YET, slotOdds, type PackRules, type PacksSince } from '../draw-pack';
import { packOdds } from '../odds';
import { seededRandom, type Rng } from '../random';
import { PACK_RULES } from '../rules';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

const set = PLACEHOLDER_SET;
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
    const counts = rules.slots.map(() => ({ 1: 0, 2: 0, 3: 0, 4: 0 }) as Record<Rarity, number>);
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

  it('counts packs since each rarity, and a natural pull resets the count', () => {
    const rules: PackRules = { ...PACK_RULES, guarantees: [] };
    const before: PacksSince = { 1: 0, 2: 0, 3: 2, 4: 7 };
    expect(drawPack(set, rules, before, unlucky).packsSince).toEqual({ 1: 0, 2: 0, 3: 3, 4: 8 });
    expect(drawPack(set, rules, before, lucky).packsSince).toEqual({ 1: 0, 2: 0, 3: 0, 4: 0 });
  });

  it('leaves out rarities the set has no cards of', () => {
    const noHolos: CardSet = { ...set, cards: set.cards.filter((c) => c.rarity < 4) };
    const draw = drawPack(noHolos, PACK_RULES, NO_PACKS_YET, lucky);
    expect(bestRarity(draw)).toBe(3);
    // The last slot's 50:38 split between rarities 2 and 3 scales up to fill the missing 12.
    expect(slotOdds(cardsByRarity(noHolos), PACK_RULES.slots[4])[3]).toBeCloseTo(38 / 88);
  });

  it("skips a guarantee the set can't meet", () => {
    const noHolos: CardSet = { ...set, cards: set.cards.filter((c) => c.rarity < 4) };
    const rules: PackRules = { ...PACK_RULES, guarantees: [{ minRarity: 4, withinPacks: 1 }] };
    expect(drawPack(noHolos, rules, NO_PACKS_YET, unlucky).guaranteed).toBeNull();
  });

  it('weights guaranteed rarities equally if the last slot never gives them', () => {
    const rules: PackRules = {
      slots: [{ 1: 1, 2: 0, 3: 0, 4: 0 }],
      guarantees: [{ minRarity: 3, withinPacks: 1 }],
    };
    expect(drawPack(set, rules, NO_PACKS_YET, unlucky).cards[0].rarity).toBe(3);
    expect(drawPack(set, rules, NO_PACKS_YET, lucky).cards[0].rarity).toBe(4);
  });

  it('throws if a slot can draw nothing from the set', () => {
    const holosOnly: CardSet = { ...set, cards: set.cards.filter((c) => c.rarity === 4) };
    const rules: PackRules = { slots: [{ 1: 1, 2: 0, 3: 0, 4: 0 }], guarantees: [] };
    expect(() => drawPack(holosOnly, rules, NO_PACKS_YET, unlucky)).toThrow(/Slot 1/);
  });
});
