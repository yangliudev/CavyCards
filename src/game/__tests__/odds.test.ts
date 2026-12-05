import { RARITIES, type CardSet } from '../card-set';
import { NO_PACKS_YET, type PackRules } from '../draw-pack';
import { cardOdds, chanceOfAtLeast, groupSlots, guaranteeStatus, luckyPackOdds, packOdds } from '../odds';
import { PACK_RULES as GAME_PACK_RULES } from '../rules';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

const set = PLACEHOLDER_SET;
/** The game's pack rules with lucky packs left out; lucky packs have their own tests. */
const PACK_RULES: PackRules = { ...GAME_PACK_RULES, lucky: undefined };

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
    // Guinea pigs and items alike: Mochi, Pip and the Hammock.
    const holos = cardOdds(set, PACK_RULES).filter((c) => c.card.rarity === 4);
    expect(holos).toHaveLength(3);
    expect(holos[0].perSlot[4]).toBeCloseTo(0.1 / 3);
    expect(holos[2].perSlot[4]).toBeCloseTo(0.1 / 3);
    expect(holos[0].perPack).toBeCloseTo(1 - (1 - 0.04 / 3) * (1 - 0.1 / 3));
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
      [5, 40],
    ]);
    expect(
      guaranteeStatus(set, PACK_RULES, { 1: 0, 2: 0, 3: 2, 4: 14, 5: 39 }).map((g) => g.packsLeft),
    ).toEqual([1, 1, 1]);
  });

  it("leaves out a guarantee the set can't meet", () => {
    const noHolos: CardSet = { ...set, cards: set.cards.filter((c) => c.rarity < 4) };
    expect(guaranteeStatus(noHolos, PACK_RULES, NO_PACKS_YET).map((g) => g.minRarity)).toEqual([3]);
  });

  describe('with lucky packs', () => {
    const chance = GAME_PACK_RULES.lucky?.chance ?? 0;

    it('mixes regular and lucky packs by their chance', () => {
      const regular = chanceOfAtLeast(set, PACK_RULES, 5);
      const luckyOnly = chanceOfAtLeast(set, { ...PACK_RULES, slots: GAME_PACK_RULES.lucky!.slots }, 5);
      expect(chanceOfAtLeast(set, GAME_PACK_RULES, 5)).toBeCloseTo((1 - chance) * regular + chance * luckyOnly);
    });

    it('keeps per-slot card odds adding up to 1', () => {
      const cards = cardOdds(set, GAME_PACK_RULES);
      GAME_PACK_RULES.slots.forEach((_, slot) => {
        expect(cards.reduce((sum, c) => sum + c.perSlot[slot], 0)).toBeCloseTo(1);
      });
    });

    it('lists the lucky odds only when packs can be lucky', () => {
      expect(luckyPackOdds(set, PACK_RULES)).toBeNull();
      expect(luckyPackOdds(set, GAME_PACK_RULES)?.[0][1]).toBe(0);
    });
  });
});
