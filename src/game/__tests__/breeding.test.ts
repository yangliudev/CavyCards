import { babyOdds, babyRarityOdds, breedsLeft, canBreed, coveredBySpares, drawBaby, pigSpares } from '../breeding';
import { pigIn, pigsOf, RARITIES, type CardSet } from '../card-set';
import { copiesOf, type Collection } from '../collection';
import { breed, newGame, type GameState } from '../game-state';
import { seededRandom } from '../random';
import { BREEDING_RULES, GAME_RULES } from '../rules';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

// A small set keeps these exact: the real set's cards are checked in set.test.ts.
const RULES = { ...GAME_RULES, set: PLACEHOLDER_SET };
const set = RULES.set;
const card = (id: string) => {
  const found = pigIn(set, id);
  if (!found) throw new Error(`no guinea pig ${id}`);
  return found;
};
// American · Dutch (rarity 1) and Abyssinian · Roan (rarity 2).
const oreo = card('oreo');
const pepper = card('pepper');
const chanceOf = (odds: ReturnType<typeof babyOdds>, id: string) => odds.find((o) => o.card.id === id)?.chance;

describe('babyOdds', () => {
  it('adds up to 1 for every pair', () => {
    for (const a of pigsOf(set)) {
      for (const b of pigsOf(set)) {
        const total = babyOdds(set, BREEDING_RULES, a, b).reduce((sum, o) => sum + o.chance, 0);
        expect(total).toBeCloseTo(1);
      }
    }
  });

  it('keeps the rarity odds whoever the parents are', () => {
    const rarity = babyRarityOdds(set, BREEDING_RULES);
    expect(rarity).toEqual({ 1: 0.5, 2: 0.35, 3: 0.11, 4: 0.03, 5: 0.01 });
    const odds = babyOdds(set, BREEDING_RULES, oreo, pepper);
    for (const r of RARITIES) {
      const total = odds.filter((o) => o.card.rarity === r).reduce((sum, o) => sum + o.chance, 0);
      expect(total).toBeCloseTo(rarity[r]);
    }
  });

  it('only ever gives guinea pigs, never items', () => {
    expect(babyOdds(set, BREEDING_RULES, oreo, pepper).every((o) => o.card.kind === 'pig')).toBe(true);
  });

  it('favors cards that take after the parents', () => {
    const odds = babyOdds(set, BREEDING_RULES, oreo, pepper);
    // Gold frames: Waffles (Peruvian · Dutch) has Oreo's pattern; Hazel (Peruvian · Agouti) has nothing.
    // Weights 0.1 × 0.6 and 0.1 × 0.1.
    expect(chanceOf(odds, 'waffles')).toBeCloseTo(0.11 * (0.06 / 0.07));
    expect(chanceOf(odds, 'hazel')).toBeCloseTo(0.11 * (0.01 / 0.07));
  });

  it('makes a pair of the same card likely to give that card again', () => {
    // Commons: Oreo 1.1 × 1.1; Biscuit and Clover share only the hair type, 1.1 × 0.1.
    expect(chanceOf(babyOdds(set, BREEDING_RULES, oreo, oreo), 'oreo')).toBeCloseTo(0.5 * (1.21 / 1.43));
  });

  it("leaves out rarities the set doesn't have", () => {
    const noHolos: CardSet = { ...set, cards: set.cards.filter((c) => c.rarity < 4) };
    const odds = babyOdds(noHolos, BREEDING_RULES, oreo, pepper);
    expect(odds.reduce((sum, o) => sum + o.chance, 0)).toBeCloseTo(1);
    expect(babyRarityOdds(noHolos, BREEDING_RULES)[4]).toBe(0);
    expect(babyRarityOdds(noHolos, BREEDING_RULES)[5]).toBe(0);
  });

  it('still spreads a rarity evenly with no chance of new traits', () => {
    const odds = babyOdds(set, { ...BREEDING_RULES, newTraitWeight: 0 }, oreo, oreo);
    // No holo shares a trait with Oreo, so both holos are equally likely.
    expect(chanceOf(odds, 'mochi')).toBeCloseTo(0.03 / 2);
    expect(chanceOf(odds, 'pip')).toBeCloseTo(0.03 / 2);
  });
});

describe('drawBaby', () => {
  it('draws babies at the odds babyOdds gives', () => {
    const rng = seededRandom(42);
    const draws = 40_000;
    const counts = new Map<string, number>();
    for (let i = 0; i < draws; i++) {
      const baby = drawBaby(set, BREEDING_RULES, oreo, pepper, rng);
      counts.set(baby.id, (counts.get(baby.id) ?? 0) + 1);
    }
    for (const { card: c, chance } of babyOdds(set, BREEDING_RULES, oreo, pepper)) {
      expect(Math.abs((counts.get(c.id) ?? 0) / draws - chance)).toBeLessThan(0.01);
    }
  });
});

describe('spares for breeding', () => {
  it('needs a spare copy of each parent', () => {
    expect(canBreed({ oreo: 2, pepper: 2 }, 'oreo', 'pepper')).toBe(true);
    expect(canBreed({ oreo: 2, pepper: 1 }, 'oreo', 'pepper')).toBe(false);
    expect(canBreed({ oreo: 2 }, 'oreo', 'pepper')).toBe(false);
  });

  it('needs two spares to pair a card with itself', () => {
    expect(canBreed({ oreo: 2 }, 'oreo', 'oreo')).toBe(false);
    expect(canBreed({ oreo: 3 }, 'oreo', 'oreo')).toBe(true);
  });

  it('counts how many more times a pair can be bred', () => {
    expect(breedsLeft({ oreo: 4, pepper: 2 }, 'oreo', 'pepper')).toBe(1);
    expect(breedsLeft({ oreo: 5 }, 'oreo', 'oreo')).toBe(2);
    expect(breedsLeft({ oreo: 3 }, 'oreo', 'pepper')).toBe(0);
  });

  it('counts only guinea pig spares as breedable', () => {
    expect(pigSpares({ oreo: 3, pepper: 1, 'hay-pile': 4 }, set)).toBe(2);
  });

  it('keeps as many chosen parents as the spares cover', () => {
    expect(coveredBySpares({ oreo: 2, pepper: 1 }, ['oreo', 'pepper'])).toEqual(['oreo']);
    expect(coveredBySpares({ oreo: 2 }, ['oreo', 'oreo'])).toEqual(['oreo']);
    expect(coveredBySpares({}, ['oreo'])).toEqual([]);
  });
});

describe('breed', () => {
  const withCollection = (collection: Collection): GameState => ({ ...newGame(RULES, 0), collection });

  it('uses one spare of each parent and adds the baby', () => {
    const before = withCollection({ oreo: 2, pepper: 2 });
    const result = breed(before, RULES, ['oreo', 'pepper'], 0, seededRandom(1));
    if (!result) throw new Error('expected a baby');
    const { state, baby } = result;
    const after = (id: string) => copiesOf(state.collection, id);
    expect(after('oreo') + after('pepper')).toBe(2 + (baby.card.id === 'oreo' || baby.card.id === 'pepper' ? 1 : 0));
    expect(Object.values(state.collection).reduce((sum, n) => sum + n, 0)).toBe(3);
    expect(baby.isNew).toBe(copiesOf(before.collection, baby.card.id) === 0);
  });

  it('can use two spares of one card', () => {
    const result = breed(withCollection({ oreo: 3 }), RULES, ['oreo', 'oreo'], 0, seededRandom(2));
    if (!result) throw new Error('expected a baby');
    const oreos = copiesOf(result.state.collection, 'oreo');
    expect(oreos).toBe(result.baby.card.id === 'oreo' ? 2 : 1);
  });

  it('never uses a last copy', () => {
    const state = withCollection({ oreo: 2, pepper: 1 });
    expect(breed(state, RULES, ['oreo', 'pepper'], 0, seededRandom(3))).toBeNull();
    expect(breed(withCollection({ oreo: 2 }), RULES, ['oreo', 'oreo'], 0, seededRandom(3))).toBeNull();
  });

  it('adds a new baby to the herd, but not a copy the player already had', () => {
    for (let seed = 0; seed < 20; seed++) {
      const result = breed(withCollection({ oreo: 2, pepper: 2 }), RULES, ['oreo', 'pepper'], 5, seededRandom(seed));
      if (!result) throw new Error('expected a baby');
      const herdIds = result.state.herd.map((pig) => pig.cardId);
      expect(herdIds).toEqual(result.baby.isNew ? [result.baby.card.id] : []);
    }
  });

  it("refuses cards that aren't in the set, and items", () => {
    expect(breed(withCollection({ ghost: 5, oreo: 5 }), RULES, ['ghost', 'oreo'], 0, seededRandom(4))).toBeNull();
    expect(breed(withCollection({ 'hay-pile': 5, oreo: 5 }), RULES, ['hay-pile', 'oreo'], 0, seededRandom(4))).toBeNull();
  });

  it('marks a baby the player never had as new', () => {
    // Every other card owned: whatever the baby is, only a Pip is new.
    const all = Object.fromEntries(set.cards.filter((c) => c.id !== 'pip').map((c) => [c.id, 3]));
    for (let seed = 0; seed < 50; seed++) {
      const result = breed(withCollection(all), RULES, ['oreo', 'pepper'], 0, seededRandom(seed));
      if (!result) throw new Error('expected a baby');
      expect(result.baby.isNew).toBe(result.baby.card.id === 'pip');
    }
  });
});
