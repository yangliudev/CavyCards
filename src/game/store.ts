import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import {
  addToHerd,
  breed,
  careFor,
  catchPopcorn,
  claim,
  collect,
  combineItems,
  decorate,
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
  type Combined,
  type Evolved,
  type GameState,
  type OpenedPack,
} from './game-state';
import type { Rarity } from '@/features/cards/types';

import type { GoalKind } from './goals';
import type { Need } from './herd';
import { GAME_RULES } from './rules';

const HOUR = 60 * 60 * 1000;

interface GameStore extends GameState {
  /** Opens a free pack if one is ready, otherwise buys one with coins. Returns its cards to reveal, or null. */
  openPack: () => OpenedPack | null;
  /** Pairs two guinea pigs if the player has the spares, and returns the baby, or null. */
  breed: (parentIds: readonly [string, string]) => Baby | null;
  /** Offers a guinea pig a veggie or pets. Null if it wanted nothing. */
  careFor: (cardId: string, given: Need) => Care | null;
  /** Catches a guinea pig popcorning. False if it isn't popcorning. */
  catchPopcorn: (cardId: string) => boolean;
  /** Collects the herd's whole coins and returns how many, or null if there isn't one yet. */
  collect: () => number | null;
  /** Moves a guinea pig into the herd. False if it can't go in. */
  addToHerd: (cardId: string) => boolean;
  /** Takes a guinea pig out of the herd. */
  removeFromHerd: (cardId: string) => void;
  /** Puts an item in a pen spot, or clears it with null. False if it can't. */
  decorate: (spot: number, cardId: string | null) => boolean;
  /** Evolves a grown guinea pig and returns what it became, or null. */
  evolve: (cardId: string) => Evolved | null;
  /** Claims a finished goal (or 'bonus') and returns the coins, or null. */
  claim: (kind: GoalKind | 'bonus') => number | null;
  /** Combines spare items of one rarity into a rarer item and returns it, or null. */
  combineItems: (rarity: Rarity) => Combined | null;
  /** Brings needs and goals up to now; with `pen`, popcorn too. */
  settle: (pen?: boolean) => void;
  /** Testing aid: fills the free-pack timer. */
  refillPacks: () => void;
  /** Testing aid: adds 50 coins. */
  addCoins: () => void;
  /** Testing aid: every content guinea pig wants something now. */
  rushHerd: () => void;
  /** Testing aid: someone popcorns now. */
  rushPopcorn: () => void;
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
        catchPopcorn: (cardId) => apply((s, now) => catchPopcorn(s, GAME_RULES, cardId, now, Math.random)) !== null,
        collect: () => apply((s, now) => collect(s, GAME_RULES, now, Math.random))?.coins ?? null,
        addToHerd: (cardId) => apply((s, now) => addToHerd(s, GAME_RULES, cardId, now)) !== null,
        removeFromHerd: (cardId) => {
          apply((s, now) => removeFromHerd(s, GAME_RULES, cardId, now));
        },
        decorate: (spot, cardId) => apply((s, now) => decorate(s, GAME_RULES, spot, cardId, now)) !== null,
        evolve: (cardId) => apply((s, now) => evolve(s, GAME_RULES, cardId, now, Math.random))?.evolved ?? null,
        claim: (kind) => apply((s, now) => claim(s, GAME_RULES, kind, now))?.coins ?? null,
        combineItems: (rarity) => apply((s, now) => combineItems(s, GAME_RULES, rarity, now, Math.random))?.combined ?? null,
        settle: (pen = false) => {
          const state = get();
          const next = settle(state, GAME_RULES, Date.now(), Math.random, pen);
          if (next !== state) set({ herd: next.herd, popcorn: next.popcorn, goals: next.goals });
        },
        refillPacks: () => set({ packTimer: { stored: GAME_RULES.timer.maxStored, since: Date.now() } }),
        addCoins: () => set((s) => ({ coins: s.coins + 50 })),
        rushHerd: () => {
          const now = Date.now();
          set((s) => ({ herd: s.herd.map((pig) => (pig.need ? pig : { ...pig, needAt: now })) }));
          get().settle(true);
        },
        rushPopcorn: () => {
          set({ popcorn: { current: null, nextAt: Date.now() } });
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
        coins: s.coins,
        herd: s.herd,
        pen: s.pen,
        earnings: s.earnings,
        popcorn: s.popcorn,
        goals: s.goals,
      }),
    },
  ),
);
