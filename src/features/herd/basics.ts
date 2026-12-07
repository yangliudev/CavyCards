import type { PenBasic } from '@/game/herd';

/** How each pen basic is shown: hay, water, food, a hideout. */
export const BASIC_ICON: Record<PenBasic, string> = { hay: '🌾', water: '💧', food: '🥕', hideout: '🏠' };

export const BASIC_NAME: Record<PenBasic, string> = { hay: 'hay', water: 'water', food: 'food', hideout: 'a hideout' };
