import {
  filterCards,
  filterCount,
  isFiltering,
  matchesFilter,
  NO_FILTER,
  toggleChoice,
  withShow,
  withType,
  type CardFilter,
} from '../card-filter';
import { cardIn } from '../card-set';
import type { Collection } from '../collection';
import { emptyPen } from '../herd';
import { GAME_RULES } from '../rules';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

// Placeholder guinea pigs used here: biscuit (American Self ●), oreo (American Dutch ●),
// clover (American Tort & White ●), nutmeg (Abyssinian Tortoiseshell ●●), pepper (Abyssinian Roan ●●).
// Items: hay-pile (hay ●), water-bottle (water ●), carrots (food ●), willow-ball (no basic ●●),
// hidey-house (hideout ●●●).
const set = PLACEHOLDER_SET;
const bare = emptyPen(GAME_RULES.herd);
const collection: Collection = { biscuit: 3, oreo: 1, nutmeg: 2, 'hay-pile': 2, 'willow-ball': 1, 'hidey-house': 1 };

const shown = (filter: CardFilter, pen = bare, owned = collection) =>
  filterCards(set.cards, filter, owned, pen).map((card) => card.id);
const card = (id: string) => {
  const found = cardIn(set, id);
  if (!found) throw new Error(id);
  return found;
};

describe('showing by what the player has', () => {
  it('shows every card with no filter', () => {
    expect(shown(NO_FILTER)).toHaveLength(set.cards.length);
    expect(isFiltering(NO_FILTER)).toBe(false);
  });

  it('shows found or missing cards', () => {
    expect(shown({ ...NO_FILTER, show: 'found' })).toEqual(['biscuit', 'oreo', 'nutmeg', 'hay-pile', 'willow-ball', 'hidey-house']);
    const missing = shown({ ...NO_FILTER, show: 'missing' });
    expect(missing).toContain('clover');
    expect(missing).not.toContain('biscuit');
    expect(missing).toHaveLength(set.cards.length - 6);
  });

  it('shows cards with a copy to spare, leaving out items whose extra copies are in the pen', () => {
    expect(shown({ ...NO_FILTER, show: 'spares' })).toEqual(['biscuit', 'nutmeg', 'hay-pile']);
    const pen = ['hay-pile', 'hay-pile', ...bare.slice(2)];
    expect(shown({ ...NO_FILTER, show: 'spares' }, pen)).toEqual(['biscuit', 'nutmeg']);
  });
});

describe('type and rarity', () => {
  it('shows one type of card', () => {
    expect(shown({ ...NO_FILTER, type: 'item' }).every((id) => card(id).kind === 'item')).toBe(true);
    expect(shown({ ...NO_FILTER, type: 'pig', show: 'found' })).toEqual(['biscuit', 'oreo', 'nutmeg']);
  });

  it('shows any of the chosen rarities, found or not', () => {
    const rare = shown({ ...NO_FILTER, rarities: [4, 5] });
    expect(rare.length).toBeGreaterThan(0);
    expect(rare.every((id) => card(id).rarity >= 4)).toBe(true);
    expect(rare.some((id) => !(id in collection))).toBe(true);
  });
});

describe('looks: hair, coat and pen basic', () => {
  it('matches any chosen hair or coat, and every part that is set', () => {
    expect(shown({ ...NO_FILTER, breeds: ['american', 'abyssinian'] })).toEqual(['biscuit', 'oreo', 'nutmeg']);
    expect(shown({ ...NO_FILTER, breeds: ['american'], patterns: ['dutch'] })).toEqual(['oreo']);
    expect(shown({ ...NO_FILTER, breeds: ['american'], rarities: [2] })).toEqual([]);
  });

  it('keeps cards not found yet out, since they don’t show their looks', () => {
    // Clover and Pepper match but haven't been found.
    expect(matchesFilter(card('clover'), { ...NO_FILTER, breeds: ['american'] }, collection, bare)).toBe(false);
    expect(matchesFilter(card('pepper'), { ...NO_FILTER, patterns: ['roan'] }, collection, bare)).toBe(false);
    expect(matchesFilter(card('water-bottle'), { ...NO_FILTER, basics: ['water'] }, collection, bare)).toBe(false);
  });

  it('matches items by pen basic, and never an item without one', () => {
    expect(shown({ ...NO_FILTER, basics: ['hay', 'hideout'] })).toEqual(['hay-pile', 'hidey-house']);
    expect(matchesFilter(card('willow-ball'), { ...NO_FILTER, basics: ['hay'] }, collection, bare)).toBe(false);
  });

  it('never matches a guinea pig by basic or an item by hair', () => {
    expect(matchesFilter(card('biscuit'), { ...NO_FILTER, basics: ['hay'] }, collection, bare)).toBe(false);
    expect(matchesFilter(card('hay-pile'), { ...NO_FILTER, breeds: ['american'] }, collection, bare)).toBe(false);
  });
});

describe('changing the filter', () => {
  it('toggles a choice on and off', () => {
    const one = toggleChoice(NO_FILTER, 'rarities', 3);
    expect(one.rarities).toEqual([3]);
    expect(toggleChoice(one, 'rarities', 3).rarities).toEqual([]);
  });

  it('narrows the type to match a hair, coat or basic', () => {
    const hair = toggleChoice(NO_FILTER, 'breeds', 'silkie');
    expect(hair).toMatchObject({ type: 'pig', breeds: ['silkie'] });
    const basic = toggleChoice(hair, 'basics', 'water');
    expect(basic).toMatchObject({ type: 'item', basics: ['water'], breeds: [], patterns: [] });
  });

  it('drops the other type’s looks when the type changes, and all of them for both types', () => {
    const pigLooks = { ...NO_FILTER, type: 'pig' as const, breeds: ['texel' as const], patterns: ['roan' as const] };
    expect(withType(pigLooks, 'item')).toMatchObject({ breeds: [], patterns: [] });
    expect(withType(pigLooks, 'pig')).toEqual(pigLooks);
    expect(withType(pigLooks, 'all')).toMatchObject({ type: 'all', breeds: [], patterns: [], basics: [] });
  });

  it('drops looks when showing missing cards, which can’t match them', () => {
    const looks = { ...NO_FILTER, breeds: ['texel' as const], rarities: [2 as const] };
    expect(withShow(looks, 'missing')).toMatchObject({ show: 'missing', breeds: [], rarities: [2] });
    expect(withShow(looks, 'found')).toMatchObject({ show: 'found', breeds: ['texel'] });
  });

  it('counts the parts set beyond what to show', () => {
    expect(filterCount({ ...NO_FILTER, show: 'found' })).toBe(0);
    expect(isFiltering({ ...NO_FILTER, show: 'found' })).toBe(true);
    expect(filterCount({ ...NO_FILTER, type: 'pig', rarities: [1, 2], breeds: ['teddy'] })).toBe(3);
  });
});
