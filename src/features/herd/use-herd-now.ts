import { accrue, type Earnings, type HerdPig } from '@/game/herd';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

/**
 * The herd and its earnings as they are at `now`: growth and treats waiting
 * worked out live, without saving anything. The store saves them whenever
 * the herd or pen changes.
 */
export function useHerdNow(now: number): { herd: readonly HerdPig[]; earnings: Earnings } {
  const herd = useGameStore((s) => s.herd);
  const earnings = useGameStore((s) => s.earnings);
  const pen = useGameStore((s) => s.pen);
  return accrue(herd, earnings, pen, GAME_RULES.set, GAME_RULES.herd, now);
}
