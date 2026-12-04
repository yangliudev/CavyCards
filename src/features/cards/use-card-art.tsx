import type { SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import { CardBack, CardFace, cardGeometry, type CardFonts } from './card-face';
import { renderImage } from './render-image';
import type { CardDef } from './types';

export interface CardArt {
  /** Pre-rendered fronts keyed by card id. */
  faces: Record<string, SkImage>;
  back: SkImage | null;
}

const NO_ART: CardArt = { faces: {}, back: null };

/**
 * Renders each card's static front, and the shared back, once into images.
 * A cached card is then one textured quad per frame; drawn from vectors it
 * re-runs every path, clip and text draw each frame. Only the moving parts
 * (holo, sheen, glow) stay live on top.
 *
 * Empty while rendering or when disabled; callers then fall back to vectors.
 */
export function useCardArt(cards: CardDef[], width: number, fonts: CardFonts, enabled: boolean): CardArt {
  const [art, setArt] = useState<CardArt>(NO_ART);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const { height } = cardGeometry(width);

    (async () => {
      const faces: Record<string, SkImage> = {};
      for (const card of cards) {
        const image = await renderImage(<CardFace card={card} width={width} fonts={fonts} />, width, height);
        if (image) faces[card.id] = image;
      }
      const back = await renderImage(<CardBack width={width} fonts={fonts} />, width, height);
      if (!cancelled) setArt({ faces, back });
    })();

    return () => {
      cancelled = true;
    };
  }, [cards, width, fonts, enabled]);

  return enabled ? art : NO_ART;
}
