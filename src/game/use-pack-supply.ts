import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { nextPackAt, packsReady } from './pack-timer';
import { GAME_RULES } from './rules';
import { useGameStore } from './store';

export interface PackSupply {
  /** Free packs ready to open. */
  ready: number;
  /** When the next free pack arrives (epoch ms), or null while the timer is full. */
  nextPackAt: number | null;
}

/**
 * Free packs ready now. Re-renders only when that changes: when a pack is
 * spent, when the next one comes in, and when the app returns to the
 * foreground (timers don't run in the background). For a ticking countdown,
 * render `nextPackAt` with a component that updates every second.
 */
export function usePackSupply(): PackSupply {
  const timer = useGameStore((s) => s.packTimer);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const unsubscribe = useGameStore.subscribe((state, prev) => {
      if (state.packTimer !== prev.packTimer) refresh();
    });
    const appState = AppState.addEventListener('change', (status) => {
      if (status === 'active') refresh();
    });
    return () => {
      unsubscribe();
      appState.remove();
    };
  }, []);

  const ready = packsReady(timer, GAME_RULES.timer, now);
  const next = nextPackAt(timer, GAME_RULES.timer, now);

  useEffect(() => {
    if (next === null) return;
    const id = setTimeout(() => setNow(Date.now()), Math.max(0, next - Date.now()) + 50);
    return () => clearTimeout(id);
  }, [next]);

  return { ready, nextPackAt: next };
}
