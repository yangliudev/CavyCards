import type { SkImage } from '@shopify/react-native-skia';
import { useEffect, useState, type ReactElement } from 'react';

import { ItemArt } from '@/features/cards/item-art';
import { PigArt } from '@/features/cards/pig-art';
import { renderImage } from '@/features/cards/render-image';
import type { ItemCard, PigCard } from '@/features/cards/types';

import { ART_ASPECT } from './pen';

/**
 * Guinea pigs and items in the pen are drawn from images rendered once from
 * their vector art, so the pen can redraw the whole herd every frame as one
 * cheap picture. Rendered a little larger than they're shown, so they stay
 * sharp scaled down. Kept for as long as the app runs, so the herd shows at
 * once the next time the tab opens.
 */
const SPRITE_W = 160;
const SPRITE_H = SPRITE_W * ART_ASPECT;

const pigSprites = new Map<string, SkImage>();
const itemSprites = new Map<string, SkImage>();

function pick(cache: Map<string, SkImage>, keys: readonly string[]): Record<string, SkImage> {
  const found: Record<string, SkImage> = {};
  for (const key of keys) {
    const image = cache.get(key);
    if (image) found[key] = image;
  }
  return found;
}

function useSprites(
  keys: readonly string[],
  cache: Map<string, SkImage>,
  draw: (key: string) => ReactElement | null,
): Record<string, SkImage> {
  const [sprites, setSprites] = useState(() => pick(cache, keys));
  const wanted = keys.join('|');

  useEffect(() => {
    let cancelled = false;
    const list = wanted ? wanted.split('|') : [];
    void (async () => {
      for (const key of list) {
        if (cache.has(key)) continue;
        const element = draw(key);
        const image = element ? await renderImage(element, SPRITE_W, SPRITE_H) : null;
        if (image) cache.set(key, image);
      }
      if (!cancelled) setSprites(pick(cache, list));
    })();
    return () => {
      cancelled = true;
    };
    // `draw` depends only on what the keys name, so the keys are enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, cache]);

  return sprites;
}

/** An image of each guinea pig, by card id. Empty for a moment the first time each one is drawn. */
export function usePigSprites(cards: readonly PigCard[]): Record<string, SkImage> {
  return useSprites(
    cards.map((card) => card.id),
    pigSprites,
    (id) => {
      const card = cards.find((c) => c.id === id);
      return card ? <PigArt look={card.look} x={0} y={0} width={SPRITE_W} /> : null;
    },
  );
}

/** An image of each item, by card id. */
export function useItemSprites(cards: readonly ItemCard[]): Record<string, SkImage> {
  return useSprites(
    cards.map((card) => card.id),
    itemSprites,
    (id) => {
      const card = cards.find((c) => c.id === id);
      return card ? <ItemArt item={card.item} x={0} y={0} width={SPRITE_W} /> : null;
    },
  );
}
