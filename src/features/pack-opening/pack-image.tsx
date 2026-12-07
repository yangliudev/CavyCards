import { Group } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import { renderImage } from '@/features/cards/render-image';
import type { PackDesign } from '@/game/card-set';

import { PackLabel, PackWrapper } from './pack-art';
import { packFonts } from './sealed-pack';

/** Packs drawn so far, as PNG data URIs, by design and size. Kept while the app runs. */
const drawn = new Map<string, string>();

/**
 * A still picture of a sealed pack, `w` points wide, as a data URI for an
 * ordinary image view. The Packs tab shows the pack this way rather than in
 * a Skia canvas, so switching tabs never has a canvas to tear down and
 * bring back. Null until it's drawn (the first time only).
 */
export function usePackImage(design: PackDesign, packSize: number, w: number, h: number): string | null {
  const key = `${design.title}@${Math.round(w)}x${Math.round(h)}`;
  const cached = drawn.get(key);
  const [rendered, setRendered] = useState<{ key: string; uri: string } | null>(null);

  useEffect(() => {
    if (cached || w <= 0 || h <= 0) return;
    let cancelled = false;
    const fonts = packFonts(w, design.title);
    void renderImage(
      <Group>
        <PackWrapper design={design} w={w} h={h} />
        <PackLabel design={design} w={w} h={h} fonts={fonts} packSize={packSize} />
      </Group>,
      w,
      h,
    ).then((image) => {
      if (!image) return;
      const uri = `data:image/png;base64,${image.encodeToBase64()}`;
      drawn.set(key, uri);
      if (!cancelled) setRendered({ key, uri });
    });
    return () => {
      cancelled = true;
    };
  }, [cached, key, design, packSize, w, h]);

  return cached ?? (rendered?.key === key ? rendered.uri : null);
}
