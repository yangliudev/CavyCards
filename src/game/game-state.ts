import type { CardDef, Rarity } from '@/features/cards/types';

import { addCards, newCardIds, type Collection } from './collection';
import { drawPack, NO_PACKS_YET, type PacksSince } from './draw-pack';
import { fullTimer, takePack, type PackTimer } from './pack-timer';
import type { Rng } from './random';
import type { GameRules } from './rules';

/** Everything saved on the device. Plain JSON, so it can be persisted as is. */
export interface GameState {
  collection: Collection;
  packTimer: PackTimer;
  packsSince: PacksSince;
  packsOpened: number;
}

export interface OpenedPack {
  /** In reveal order. */
  cards: CardDef[];
  /** Ids of the cards in this pack the player didn't own before it. */
  newCardIds: string[];
  /** The minimum rarity a guarantee forced onto the last card, or null if none fired. */
  guaranteed: Rarity | null;
}

export function newGame(rules: GameRules, now: number): GameState {
  return {
    collection: {},
    packTimer: fullTimer(rules.timer, now),
    packsSince: NO_PACKS_YET,
    packsOpened: 0,
  };
}

/**
 * Spends one free pack and adds its cards to the collection. Returns null,
 * changing nothing, if no pack is ready.
 */
export function openPack(
  state: GameState,
  rules: GameRules,
  now: number,
  rng: Rng,
): { state: GameState; pack: OpenedPack } | null {
  const packTimer = takePack(state.packTimer, rules.timer, now);
  if (!packTimer) return null;

  const draw = drawPack(rules.set, rules.pack, state.packsSince, rng);
  return {
    state: {
      collection: addCards(state.collection, draw.cards),
      packTimer,
      packsSince: draw.packsSince,
      packsOpened: state.packsOpened + 1,
    },
    pack: {
      cards: draw.cards,
      newCardIds: newCardIds(state.collection, draw.cards),
      guaranteed: draw.guaranteed,
    },
  };
}
