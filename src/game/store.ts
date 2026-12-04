import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import { newGame, openPack, type GameState, type OpenedPack } from './game-state';
import { fullTimer } from './pack-timer';
import { GAME_RULES } from './rules';

interface GameStore extends GameState {
  /** Spends a free pack if one is ready and returns its cards to reveal, or null. */
  openPack: () => OpenedPack | null;
  /** Testing aid: makes every free pack ready now. */
  refillPacks: () => void;
  /** Testing aid: starts over with an empty collection. */
  resetSave: () => void;
}

/**
 * The SQLite key-value store through its synchronous methods: the saved game
 * then loads while the store is created, before anything renders.
 */
const deviceStorage: StateStorage = {
  getItem: (key) => Storage.getItemSync(key),
  setItem: (key, value) => Storage.setItemSync(key, value),
  removeItem: (key) => {
    Storage.removeItemSync(key);
  },
};

/** The player's saved game. All the rules live in src/game; this only stores the result. */
export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      ...newGame(GAME_RULES, Date.now()),
      openPack: () => {
        const result = openPack(get(), GAME_RULES, Date.now(), Math.random);
        if (!result) return null;
        set(result.state);
        return result.pack;
      },
      refillPacks: () => set({ packTimer: fullTimer(GAME_RULES.timer, Date.now()) }),
      resetSave: () => set(newGame(GAME_RULES, Date.now())),
    }),
    {
      name: 'cavy-cards/game',
      // Raise this and add `migrate` whenever GameState's shape changes.
      version: 1,
      storage: createJSONStorage(() => deviceStorage),
      partialize: ({ collection, packTimer, packsSince, packsOpened }): GameState => ({
        collection,
        packTimer,
        packsSince,
        packsOpened,
      }),
    },
  ),
);
