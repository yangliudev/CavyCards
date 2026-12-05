import { isPig, type CardDef } from '@/features/cards/types';

import { itemsOf, pigsOf, RARITIES } from '../card-set';
import { MEET_THE_HERD } from '../sets/meet-the-herd';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

const set = MEET_THE_HERD;
const count = (cards: readonly CardDef[], rarity: number) => cards.filter((c) => c.rarity === rarity).length;
const combo = (card: CardDef) => (isPig(card) ? `${card.look.breed}/${card.look.pattern}` : '');

describe('Meet the Herd', () => {
  it('has 100 cards, numbered 1 to 100 in order, with unique ids', () => {
    expect(set.cards).toHaveLength(100);
    expect(set.cards.map((c) => c.number)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(new Set(set.cards.map((c) => c.id)).size).toBe(100);
  });

  it('has 80 guinea pigs and 20 items, in a pyramid of rarities', () => {
    expect(pigsOf(set)).toHaveLength(80);
    expect(itemsOf(set)).toHaveLength(20);
    expect(RARITIES.map((r) => count(set.cards, r))).toEqual([38, 28, 17, 11, 6]);
    expect(RARITIES.map((r) => count(itemsOf(set), r))).toEqual([8, 6, 4, 2, 0]);
  });

  it('gives each rarity its finish', () => {
    const finish = { 1: 'plain', 2: 'plain', 3: 'goldFrame', 4: 'holo', 5: 'fullArt' };
    for (const card of set.cards) expect(card.finish).toBe(finish[card.rarity]);
  });

  it('poses only its full-art cards, each a different behavior', () => {
    const posed = pigsOf(set).filter((c) => c.pose);
    expect(posed.map((c) => c.id)).toEqual(pigsOf(set).filter((c) => c.rarity === 5).map((c) => c.id));
    expect(new Set(posed.map((c) => c.pose)).size).toBe(posed.length);
  });

  it('has every breed and pattern among its commoner guinea pigs, so breeding can aim for any card', () => {
    const pigs = pigsOf(set);
    const common = pigs.filter((c) => c.rarity <= 2);
    for (const trait of ['breed', 'pattern'] as const) {
      const all = new Set(pigs.map((c) => c.look[trait]));
      expect(new Set(common.map((c) => c.look[trait]))).toEqual(all);
    }
  });

  it('gives each full-art card a breed and pattern no other card has', () => {
    const pigs = pigsOf(set);
    for (const card of pigs.filter((c) => c.rarity === 5)) {
      expect(pigs.filter((c) => combo(c) === combo(card))).toHaveLength(1);
    }
  });

  it('keeps the placeholder cards’ ids, but for Oreo, now Cookie', () => {
    const ids = new Set(set.cards.map((c) => c.id));
    const missing = PLACEHOLDER_SET.cards.map((c) => c.id).filter((id) => !ids.has(id));
    expect(missing).toEqual(['oreo']);
    expect(ids.has('cookie')).toBe(true);
  });

  it('draws each item from a different picture', () => {
    const kinds = itemsOf(set).map((c) => c.item);
    expect(new Set(kinds).size).toBe(kinds.length);
  });
});
