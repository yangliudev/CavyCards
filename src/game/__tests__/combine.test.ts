import {
  combinableRarities,
  combineOdds,
  combinesInto,
  combinesLeft,
  drawCombined,
  itemSparesOf,
  pickCombineInputs,
} from '../combine';
import { combineItems, newGame, type GameState } from '../game-state';
import { emptyPen } from '../herd';
import { seededRandom } from '../random';
import { GAME_RULES, type GameRules } from '../rules';
import { PLACEHOLDER_SET } from '../sets/placeholder-set';

// The placeholder set's items: hay-pile, pellet-bowl, carrots and water-bottle (●○○○○);
// peaflakes, dandelions and willow-ball (●●○○○); hidey-house and fleece-tunnel (●●●○○); hammock (●●●●○).
const set = PLACEHOLDER_SET;
const rules: GameRules = { ...GAME_RULES, set };
const combine = { copies: 3 };
const bare = emptyPen(GAME_RULES.herd);

describe('item spares', () => {
  it('keeps the last copy, and any in the pen', () => {
    expect(itemSparesOf({ 'hay-pile': 3 }, bare, 'hay-pile')).toBe(2);
    expect(itemSparesOf({ 'hay-pile': 1 }, bare, 'hay-pile')).toBe(0);
    const pen = ['hay-pile', 'hay-pile', null];
    expect(itemSparesOf({ 'hay-pile': 3 }, pen, 'hay-pile')).toBe(1);
    expect(itemSparesOf({ 'hay-pile': 2 }, pen, 'hay-pile')).toBe(0);
  });
});

describe('what combining makes', () => {
  it('goes one rarity up, while the set has items there', () => {
    expect(combinesInto(set, 1)).toBe(2);
    expect(combinesInto(set, 3)).toBe(4);
    expect(combinesInto(set, 4)).toBeNull();
    expect(combinableRarities(set)).toEqual([1, 2, 3]);
  });

  it('makes each item of the next rarity equally likely', () => {
    const odds = combineOdds(set, 1);
    expect(odds.map((o) => o.card.id)).toEqual(['peaflakes', 'dandelions', 'willow-ball']);
    for (const o of odds) expect(o.chance).toBeCloseTo(1 / 3);
    expect(combineOdds(set, 4)).toEqual([]);
  });

  it('draws one of them', () => {
    const rng = seededRandom(3);
    for (let i = 0; i < 20; i++) expect(drawCombined(set, 2, rng)?.rarity).toBe(3);
    expect(drawCombined(set, 4, rng)).toBeNull();
  });
});

describe('picking the spares', () => {
  it('takes from the items the player has most of', () => {
    const collection = { 'hay-pile': 4, carrots: 2, 'water-bottle': 1 };
    expect(pickCombineInputs(collection, bare, set, 1, combine)).toEqual(['hay-pile', 'hay-pile', 'hay-pile']);
  });

  it('spreads the picks across items with as many spares, earlier in the set first', () => {
    const collection = { 'hay-pile': 3, carrots: 3 };
    expect(pickCombineInputs(collection, bare, set, 1, combine)).toEqual(['hay-pile', 'carrots', 'hay-pile']);
  });

  it('counts how many combines the spares make', () => {
    expect(combinesLeft({ 'hay-pile': 4, carrots: 3, 'water-bottle': 2 }, bare, set, 1, combine)).toBe(2);
    expect(combinesLeft({ 'hay-pile': 3 }, bare, set, 1, combine)).toBe(0);
    expect(combinesLeft({ hammock: 9 }, bare, set, 4, combine)).toBe(0);
  });

  it('needs enough spares of that rarity', () => {
    expect(pickCombineInputs({ 'hay-pile': 2, carrots: 2 }, bare, set, 1, combine)).toBeNull();
    expect(pickCombineInputs({ 'hay-pile': 9, peaflakes: 1 }, bare, set, 2, combine)).toBeNull();
    expect(pickCombineInputs({ hammock: 9 }, bare, set, 4, combine)).toBeNull();
  });
});

describe('combineItems', () => {
  const now = new Date(2026, 11, 7, 9).getTime();
  const rng = seededRandom(11);
  const start: GameState = { ...newGame(rules, now), collection: { 'hay-pile': 3, carrots: 2, 'water-bottle': 1 } };

  it('trades spares for a rarer item', () => {
    const result = combineItems(start, rules, 1, now, rng);
    expect(result?.combined.used).toEqual(['hay-pile', 'hay-pile', 'carrots']);
    expect(result?.combined.card.rarity).toBe(2);
    expect(result?.combined.isNew).toBe(true);
    const after = result!.state.collection;
    expect(after['hay-pile']).toBe(1);
    expect(after.carrots).toBe(1);
    expect(after['water-bottle']).toBe(1);
    expect(after[result!.combined.card.id]).toBe(1);
  });

  it('changes nothing without the spares', () => {
    const placed = { ...start, pen: ['hay-pile', 'hay-pile', ...start.pen.slice(2)] };
    expect(combineItems(placed, rules, 1, now, rng)).toBeNull();
  });
});
