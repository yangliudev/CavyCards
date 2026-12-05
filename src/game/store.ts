import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import {
  addToHerd,
  breed,
  careFor,
  catchZoomies,
  claim,
  collect,
  decorate,
  enterShow,
  evolve,
  fastForward,
  migrateSave,
  newGame,
  openPack,
  removeFromHerd,
  SAVE_VERSION,
  settle,
  type Baby,
  type Care,
  type Evolved,
  type GameState,
  type OpenedPack,
} from './game-state';
import type { GoalKind } from './goals';
import type { Need } from './herd';
import { GAME_RULES } from './rules';
import type { ShowResult } from './show';

const HOUR = 60 * 60 * 1000;

interface GameStore extends GameState {
  /** Opens a free pack if one is ready, otherwise buys one with treats. Returns its cards to reveal, or null. */
  openPack: () => OpenedPack | null;
  /** Pairs two guinea pigs if the player has the spares, and returns the baby, or null. */
  breed: (parentIds: readonly [string, string]) => Baby | null;
  /** Offers a guinea pig a veggie or pets. Null if it wanted nothing. */
  careFor: (cardId: string, given: Need) => Care | null;
  /** Catches a guinea pig doing zoomies. False if it isn't zooming. */
  catchZoomies: (cardId: string) => boolean;
  /** Collects the herd's whole treats and returns how many, or null if there isn't one yet. */
  collect: () => number | null;
  /** Moves a guinea pig into the herd. False if it can't go in. */
  addToHerd: (cardId: string) => boolean;
  /** Takes a guinea pig out of the herd. */
  removeFromHerd: (cardId: string) => void;
  /** Puts an item in a pen spot, or clears it with null. False if it can't. */
  decorate: (spot: number, cardId: string | null) => boolean;
  /** Evolves a grown guinea pig and returns what it became, or null. */
  evolve: (cardId: string) => Evolved | null;
  /** Claims a finished goal (or 'bonus') and returns the treats, or null. */
  claim: (kind: GoalKind | 'bonus') => number | null;
  /** Enters a guinea pig in today's show and returns the result, or null. */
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
  /** Testing aid: the herd earns and grows 12 hours' worth. */
  rushGrowth: () => void;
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
        catchZoomies: (cardId) => apply((s, now) => catchZoomies(s, GAME_RULES, cardId, now, Math.random)) !== null,
        collect: () => apply((s, now) => collect(s, GAME_RULES, now, Math.random))?.treats ?? null,
        addToHerd: (cardId) => apply((s, now) => addToHerd(s, GAME_RULES, cardId, now)) !== null,
        removeFromHerd: (cardId) => {
          apply((s, now) => removeFromHerd(s, GAME_RULES, cardId, now));
        },
        decorate: (spot, cardId) => apply((s, now) => decorate(s, GAME_RULES, spot, cardId, now)) !== null,
        evolve: (cardId) => apply((s, now) => evolve(s, GAME_RULES, cardId, now, Math.random))?.evolved ?? null,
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
          set({ zoomies: { current: null, nextAt: Date.now() } });
          get().settle(true);
        },
        rushGrowth: () => {
          const next = fastForward(get(), GAME_RULES, 12 * HOUR, Date.now());
          set({ herd: next.herd, earnings: next.earnings });
        },
        resetSave: () => set(newGame(GAME_RULES, Date.now())),
      };
    },
    {
      name: 'cavy-cards/game',
      version: SAVE_VERSION,
      storage: createJSONStorage(() => deviceStorage),
      migrate: (saved, version) => migrateSave(saved, version, GAME_RULES, Date.now()),
      partialize: (s): GameState => ({
        collection: s.collection,
        packTimer: s.packTimer,
        packsSince: s.packsSince,
        packsOpened: s.packsOpened,
        treats: s.treats,
        herd: s.herd,
        pen: s.pen,
        earnings: s.earnings,
        zoomies: s.zoomies,
        goals: s.goals,
        lastShow: s.lastShow,
        rosettes: s.rosettes,
      }),
    },
  ),
);
