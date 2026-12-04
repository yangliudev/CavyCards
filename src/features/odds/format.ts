import type { Rarity } from '@/features/cards/types';

/** A rarity as filled and empty pips: 3 → "●●●○". */
export function rarityPips(rarity: Rarity): string {
  return '●'.repeat(rarity) + '○'.repeat(4 - rarity);
}

/**
 * A probability as a percentage with at most one decimal: 0.164 → "16.4%",
 * 0.65 → "65%". Never rounds a possible event to 0% or an uncertain one to 100%.
 */
export function formatPercent(p: number): string {
  if (p <= 0) return '–';
  if (p >= 1) return '100%';
  const pct = Number((p * 100).toFixed(1));
  if (pct < 0.1) return '<0.1%';
  if (pct >= 100) return '>99.9%';
  return `${pct}%`;
}
