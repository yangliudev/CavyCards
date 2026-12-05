import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import {
  breed,
  careFor,
  catchZoomies,
  claim,
  enterShow,
  fromOldSave,
  newGame,
  openPack,
  settle,
  type Baby,
  type Care,
  type GameState,
  type OpenedPack,
  type SavedVersion2,
  type Thanks,
} from './game-state';
import type { GoalKind } from './goals';
import type { Need } from './herd';
import { GAME_RULES } from './rules';
import type { ShowResult } from './show';

interface GameStore extends GameState {
  /** Opens a free pack if one is ready, otherwise buys one with treats. Returns its cards to reveal, or null. */
  openPack: () => OpenedPack | null;
  /** Pairs two cards if the player has the spares, and returns the baby, or null. */
  breed: (parentIds: readonly [string, string]) => Baby | null;
  /** Offers a guinea pig a veggie or pets. Null if it wanted nothing. */
  careFor: (cardId: string, given: Need) => Care | null;
  /** Catches a guinea pig doing zoomies. Null if it isn't zooming. */
  catchZoomies: (cardId: string) => Thanks | null;
  /** Claims a finished goal (or 'bonus') and returns the treats, or null. */
  claim: (kind: GoalKind | 'bonus') => number | null;
  /** Enters a card in today's show and returns the result, or null. */
  enterShow: (cardId: string) => ShowResult | null;
  /** Brings needs and goals up to now; with `pen`, zoomies too. */
  settle: (pen?: boolean) => void;
  /** Testing aid: fills the free-pack timer. */
  refillPacks: () => void;
  /** Testing aid: adds 50 treats. */
  addTreats: () => void;
  /** Testing aid: every content guinea pig wants something now. */
  rushHerd: () => void;
  /** Testing aid: someone gets the zoomies now. */
  rushZoomies: () => void;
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
    (set, get) => {
      /** Runs one game-state function on the current state and saves the result if it changed anything. */
      function apply<T>(run: (state: GameState, now: number) => ({ state: GameState } & T) | null): T | null {
        const result = run(get(), Date.now());
        if (!result) return null;
        set(result.state);
        return result;
      }

      return {
        ...newGame(GAME_RULES, Date.now()),
        openPack: () => apply((s, now) => openPack(s, GAME_RULES, now, Math.random))?.pack ?? null,
        breed: (parentIds) => apply((s, now) => breed(s, GAME_RULES, parentIds, now, Math.random))?.baby ?? null,
        careFor: (cardId, given) => apply((s, now) => careFor(s, GAME_RULES, cardId, given, now, Math.random))?.care ?? null,
        catchZoomies: (cardId) => apply((s, now) => catchZoomies(s, GAME_RULES, cardId, now, Math.random))?.thanks ?? null,
        claim: (kind) => apply((s, now) => claim(s, GAME_RULES, kind, now))?.treats ?? null,
        enterShow: (cardId) => apply((s, now) => enterShow(s, GAME_RULES, cardId, now, Math.random))?.result ?? null,
        settle: (pen = false) => {
          const state = get();
          const next = settle(state, GAME_RULES, Date.now(), Math.random, pen);
          if (next !== state) set({ herd: next.herd, zoomies: next.zoomies, goals: next.goals });
        },
        refillPacks: () => set({ packTimer: { stored: GAME_RULES.timer.maxStored, since: Date.now() } }),
        addTreats: () => set((s) => ({ treats: s.treats + 50 })),
        rushHerd: () => {
          const now = Date.now();
          set((s) => ({ herd: s.herd.map((pig) => (pig.need ? pig : { ...pig, needAt: now })) }));
          get().settle(true);
        },
        rushZoomies: () => {
          set((s) => ({ zoomies: { current: null, nextAt: Date.now() } }));
          get().settle(true);
        },
        resetSave: () => set(newGame(GAME_RULES, Date.now())),
      };
    },
    {
      name: 'cavy-cards/game',
      // Raise this and handle the old version in `migrate` whenever GameState's shape changes.
      version: 3,
      storage: createJSONStorage(() => deviceStorage),
      migrate: (saved, version) =>
        version < 3 ? fromOldSave(saved as SavedVersion2, GAME_RULES, Date.now()) : (saved as GameState),
      partialize: (s): GameState => ({
        collection: s.collection,
        packTimer: s.packTimer,
        packsSince: s.packsSince,
        packsOpened: s.packsOpened,
        treats: s.treats,
        treatsToday: s.treatsToday,
        herd: s.herd,
        zoomies: s.zoomies,
        goals: s.goals,
        lastShow: s.lastShow,
        rosettes: s.rosettes,
      }),
    },
  ),
);
