import { pigIn, pigsOf } from '../card-set';
import { canEvolveFurther, drawEvolution, evolveOdds } from '../evolve';
import { seededRandom } from '../random';
import { GAME_RULES } from '../rules';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

// A small set keeps these exact: the real set's cards are checked in set.test.ts.
const { breeding } = GAME_RULES;
const set = PLACEHOLDER_SET;
const card = (id: string) => {
  const found = pigIn(set, id);
  if (!found) throw new Error(`no guinea pig ${id}`);
  return found;
};

describe('evolveOdds', () => {
  it('offers guinea pigs one rarity up, adding up to 1', () => {
    const odds = evolveOdds(set, card('biscuit'), breeding);
    expect(odds.length).toBeGreaterThan(0);
    expect(odds.every((o) => o.card.rarity === 2 && o.card.kind === 'pig')).toBe(true);
    expect(odds.reduce((sum, o) => sum + o.chance, 0)).toBeCloseTo(1);
  });

  it('favors the ones that take after it, weighed like breeding', () => {
    // Mochi (Teddy · Himalayan) → Popcorn (Peruvian · Himalayan) shares the pattern; Zoomie shares nothing.
    const top = Object.fromEntries(evolveOdds(set, card('mochi'), breeding).map((o) => [o.card.id, o.chance]));
    const w = breeding.newTraitWeight;
    expect(top.popcorn / top.zoomie).toBeCloseTo(((1 + w) * w) / (w * w));
    // Pepper (Abyssinian · Roan) → Hazel or Waffles: neither shares a trait, so it's even.
    const even = evolveOdds(set, card('pepper'), breeding);
    expect(even.map((o) => o.card.rarity)).toEqual([3, 3]);
    expect(even[0].chance).toBeCloseTo(even[1].chance);
  });

  it('leaves out guinea pigs already in the herd, unless none would be left', () => {
    const open = evolveOdds(set, card('mochi'), breeding, ['popcorn']);
    expect(open.map((o) => o.card.id)).toEqual(['zoomie']);
    const all = evolveOdds(set, card('mochi'), breeding, ['popcorn', 'zoomie']);
    expect(all.map((o) => o.card.id)).toEqual(['popcorn', 'zoomie']);
  });

  it('has nothing above the top rarity', () => {
    expect(evolveOdds(set, card('popcorn'), breeding)).toEqual([]);
    expect(canEvolveFurther(set, card('popcorn'))).toBe(false);
    expect(canEvolveFurther(set, card('biscuit'))).toBe(true);
  });
});

describe('drawEvolution', () => {
  it('draws a rarer guinea pig, or null at the top', () => {
    const rng = seededRandom(3);
    for (const from of pigsOf(set).filter((c) => c.rarity < 5)) {
      const to = drawEvolution(set, from, breeding, [], rng);
      expect(to && to.rarity).toBe(from.rarity + 1);
    }
    expect(drawEvolution(set, card('zoomie'), breeding, [], rng)).toBeNull();
  });
});
