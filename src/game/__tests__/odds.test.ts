import { RARITIES, type CardSet } from '../card-set';
import { NO_PACKS_YET } from '../draw-pack';
import { cardOdds, chanceOfAtLeast, groupSlots, guaranteeStatus, packOdds } from '../odds';
import { PACK_RULES } from '../rules';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

const set = PLACEHOLDER_SET;

describe('odds', () => {
  it('gives each slot rarity odds that add up to 1', () => {
    for (const odds of packOdds(set, PACK_RULES)) {
      expect(RARITIES.reduce((sum, r) => sum + odds[r], 0)).toBeCloseTo(1);
    }
  });

  it('gives each slot card odds that add up to 1', () => {
    const cards = cardOdds(set, PACK_RULES);
    PACK_RULES.slots.forEach((_, slot) => {
      expect(cards.reduce((sum, c) => sum + c.perSlot[slot], 0)).toBeCloseTo(1);
    });
  });

  it('works out the chance of a rare in a pack', () => {
    // Only the last two slots can give rarity 3+: 30% and 50%.
    expect(chanceOfAtLeast(set, PACK_RULES, 3)).toBeCloseTo(1 - 0.7 * 0.5);
    expect(chanceOfAtLeast(set, PACK_RULES, 1)).toBeCloseTo(1);
  });

  it('splits a rarity evenly across its cards', () => {
    const holos = cardOdds(set, PACK_RULES).filter((c) => c.card.rarity === 4);
    expect(holos).toHaveLength(2);
    expect(holos[0].perSlot[4]).toBeCloseTo(0.12 / 2);
    expect(holos[0].perPack).toBeCloseTo(1 - (1 - 0.05 / 2) * (1 - 0.12 / 2));
  });

  it('groups cards in a row with identical odds', () => {
    const groups = groupSlots(packOdds(set, PACK_RULES));
    expect(groups.map((g) => [g.from, g.to])).toEqual([
      [1, 3],
      [4, 4],
      [5, 5],
    ]);
  });
});

describe('guaranteeStatus', () => {
  it('counts down to each guarantee', () => {
    expect(guaranteeStatus(set, PACK_RULES, NO_PACKS_YET).map((g) => [g.minRarity, g.packsLeft])).toEqual([
      [3, 3],
      [4, 15],
    ]);
    expect(
      guaranteeStatus(set, PACK_RULES, { 1: 0, 2: 0, 3: 2, 4: 14 }).map((g) => g.packsLeft),
    ).toEqual([1, 1]);
  });

  it("leaves out a guarantee the set can't meet", () => {
    const noHolos: CardSet = { ...set, cards: set.cards.filter((c) => c.rarity < 4) };
    expect(guaranteeStatus(noHolos, PACK_RULES, NO_PACKS_YET).map((g) => g.minRarity)).toEqual([3]);
  });
});
