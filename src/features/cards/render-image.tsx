import { drawAsImage, Group, type SkImage } from '@shopify/react-native-skia';
import type { ReactElement } from 'react';
import { PixelRatio } from 'react-native';

/**
 * Renders Skia elements laid out in a width × height box (canvas units) into
 * an image at screen resolution, so it can be drawn later as one textured
 * quad. That stays cheap under any transform, perspective included, where
 * the equivalent vector drawing can fall off the GPU's fast paths.
 */
export function renderImage(element: ReactElement, width: number, height: number): Promise<SkImage | null> {
  const density = Math.min(PixelRatio.get(), 3);
  return drawAsImage(<Group transform={[{ scale: density }]}>{element}</Group>, {
    width: Math.ceil(width * density),
    height: Math.ceil(height * density),
  });
}
