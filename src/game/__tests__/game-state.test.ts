import { addCards, copiesOf, newCardIds, progressInSet, removeCopies, spareCopies, sparesOf } from '../collection';
import { newGame, openPack, type GameState } from '../game-state';
import { seededRandom } from '../random';
import { GAME_RULES } from '../rules';

const rules = GAME_RULES;
const [biscuit, oreo] = rules.set.cards;

describe('collection', () => {
  it('counts copies', () => {
    const collection = addCards({}, [biscuit, oreo, biscuit]);
    expect(copiesOf(collection, biscuit.id)).toBe(2);
    expect(copiesOf(collection, oreo.id)).toBe(1);
    expect(copiesOf(collection, 'nobody')).toBe(0);
  });

  it('lists each new card once, in pack order', () => {
    expect(newCardIds({ [oreo.id]: 1 }, [biscuit, oreo, biscuit])).toEqual([biscuit.id]);
  });

  it('tracks set progress by distinct cards', () => {
    const collection = addCards({}, [biscuit, biscuit, oreo]);
    expect(progressInSet(collection, rules.set)).toEqual({ owned: 2, total: rules.set.cards.length });
  });

  it('counts spare copies beyond the first of each card', () => {
    expect(spareCopies({})).toBe(0);
    expect(spareCopies(addCards({}, [biscuit, biscuit, biscuit, oreo]))).toBe(2);
    expect(sparesOf({ [biscuit.id]: 3 }, biscuit.id)).toBe(2);
    expect(sparesOf({}, biscuit.id)).toBe(0);
  });

  it('removes copies, dropping cards that reach zero', () => {
    const collection = { [biscuit.id]: 3, [oreo.id]: 1 };
    expect(removeCopies(collection, [biscuit.id, biscuit.id, oreo.id])).toEqual({ [biscuit.id]: 1 });
    expect(collection).toEqual({ [biscuit.id]: 3, [oreo.id]: 1 });
  });
});

describe('openPack', () => {
  const rng = seededRandom(5);

  function open(state: GameState, now: number) {
    const result = openPack(state, rules, now, rng);
    if (!result) throw new Error(`no pack ready at ${now}`);
    return result;
  }

  it('spends a pack and adds its cards to the collection', () => {
    const { state, pack } = open(newGame(rules, 0), 0);
    expect(pack.cards).toHaveLength(5);
    expect(state.packsOpened).toBe(1);
    expect(state.packTimer.stored).toBe(rules.timer.maxStored - 1);
    const total = Object.values(state.collection).reduce((sum, n) => sum + n, 0);
    expect(total).toBe(5);
  });

  it('marks only cards the player did not own as new', () => {
    const first = open(newGame(rules, 0), 0);
    expect(first.pack.newCardIds).toEqual([...new Set(first.pack.cards.map((c) => c.id))]);
    const second = open(first.state, 0);
    for (const id of second.pack.newCardIds) expect(first.state.collection[id]).toBeUndefined();
  });

  it('returns null and changes nothing when no pack is ready', () => {
    let state = newGame(rules, 0);
    for (let i = 0; i < rules.timer.maxStored; i++) state = open(state, 0).state;
    expect(openPack(state, rules, 0, rng)).toBeNull();
    expect(openPack(state, rules, rules.timer.intervalMs, rng)).not.toBeNull();
  });

  it('saves as plain JSON', () => {
    const { state } = open(newGame(rules, 0), 0);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});
