import { create } from 'zustand';

import { useGameStore } from '@/game/store';

/*
 * A hidden cheat menu at the bottom of Settings, for testing on any build,
 * the store build included: tap the version line seven times quickly to show
 * or hide it. The game is free with nothing to buy, so a cheat costs nothing
 * but the player's own fun. Not saved: it's hidden again each time the app
 * opens.
 */

export const useCheats = create<{ shown: boolean }>(() => ({ shown: false }));

export interface Cheat {
  label: string;
  detail?: string;
  run: () => void;
}

/** The herd screen checks every 10 seconds, so a popcorn set for 10 seconds from now starts within 20. */
const POPCORN_IN_MS = 10_000;

export const CHEATS: readonly Cheat[] = [
  { label: 'Fill free packs', run: () => useGameStore.getState().refillPacks() },
  { label: 'Add 500 coins', run: () => useGameStore.getState().addCoins(500) },
  {
    label: 'Herd wants something',
    detail: 'Every content guinea pig asks for a veggie or pets now.',
    run: () => useGameStore.getState().rushHerd(),
  },
  {
    label: 'Popcorn soon',
    detail: 'Go to your herd: someone popcorns within 20 seconds.',
    run: () => useGameStore.getState().rushPopcorn(POPCORN_IN_MS),
  },
  {
    label: 'Skip 12 hours',
    detail: 'Your herd earns and grows as if 12 hours went by.',
    run: () => useGameStore.getState().rushGrowth(),
  },
];
