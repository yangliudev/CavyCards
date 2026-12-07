import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import { migrateSave, newGame, SAVE_VERSION, type GameState } from '../game-state';
import { GAME_RULES } from '../rules';

const rules = GAME_RULES;

/** Loads a stored save the way the app's store does, through zustand's persist and our migrate. */
function load(stored: { state: unknown; version: number }): GameState {
  const items = new Map([['save', JSON.stringify(stored)]]);
  const storage: StateStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
  const store = create<GameState>()(
    persist(() => newGame(rules, 0), {
      name: 'save',
      version: SAVE_VERSION,
      storage: createJSONStorage(() => storage),
      migrate: (saved, version) => migrateSave(saved, version, rules, 0),
    }),
  );
  return store.getState();
}

describe('loading a saved game', () => {
  it('upgrades a version 4 save, keeping the collection, herd and items', () => {
    const v4 = {
      ...newGame(rules, 0),
      collection: { biscuit: 2, clover: 1, 'hay-pile': 1 },
      treats: 12,
      herd: [{ cardId: 'biscuit', need: 'pets', needAt: 5, happyUntil: 0, grown: 1000 }],
      pen: ['hay-pile', null, null, null, null, null],
    };
    const state = load({ state: v4, version: 4 });
    expect(state.collection).toEqual(v4.collection);
    expect(state.coins).toBe(12);
    expect(state.herd).toEqual(v4.herd);
    expect(state.pen).toHaveLength(rules.herd.areas.openAt.length * rules.herd.areas.spots);
    expect(state.pen[0]).toBe('hay-pile');
  });

  it('upgrades a version 5 save, moving renamed cards to their new ids', () => {
    const v5 = {
      ...newGame(rules, 0),
      collection: { oreo: 1, biscuit: 2 },
      herd: [{ cardId: 'oreo', need: null, needAt: 5, happyUntil: 0, grown: 0 }],
      lastShow: null,
      rosettes: {},
    };
    const state = load({ state: v5, version: 5 });
    expect(state.collection).toEqual({ cookie: 1, biscuit: 2 });
    expect(state.herd.map((pig) => pig.cardId)).toEqual(['cookie']);
  });

  it('upgrades a version 3 save', () => {
    const state = load({ state: { collection: { biscuit: 1 }, treats: 4 }, version: 3 });
    expect(state.collection).toEqual({ biscuit: 1 });
    expect(state.coins).toBe(4);
  });

  it('upgrades a version 6 save, turning treats into coins and zoomies into popcorn', () => {
    const { coins: _coins, popcorn, ...rest } = newGame(rules, 0);
    const v6 = { ...rest, treats: 21, zoomies: { ...popcorn, nextAt: 99 } };
    const state = load({ state: v6, version: 6 });
    expect(state.coins).toBe(21);
    expect(state.popcorn.nextAt).toBe(99);
    expect(state).not.toHaveProperty('treats');
  });

  it('loads a current save as it is', () => {
    const saved = { ...newGame(rules, 0), coins: 30 };
    expect(load({ state: saved, version: SAVE_VERSION }).coins).toBe(30);
  });
});
