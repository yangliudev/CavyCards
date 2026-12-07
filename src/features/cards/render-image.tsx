import { drawAsPicture, Group, Skia, type SkImage } from '@shopify/react-native-skia';
import type { ReactElement } from 'react';
import { PixelRatio } from 'react-native';

/**
 * Renders Skia elements laid out in a width × height box (canvas units) into
 * an image at screen resolution, so it can be drawn later as one textured
 * quad. That stays cheap under any transform, perspective included, where
 * the equivalent vector drawing can fall off the GPU's fast paths.
 *
 * Does what Skia's `drawAsImage` does, but frees the recording, the
 * offscreen surface and its snapshot as soon as the image is made, rather
 * than leaving them for the garbage collector, which can let several
 * megabytes a row pile up while the binder is filtered or scrolled. Resolves
 * to null, instead of throwing, when the device has no memory for the
 * surface; callers can try again later.
 */
export async function renderImage(element: ReactElement, width: number, height: number): Promise<SkImage | null> {
  const density = Math.min(PixelRatio.get(), 3);
  const picture = await drawAsPicture(<Group transform={[{ scale: density }]}>{element}</Group>);
  try {
    const surface = Skia.Surface.MakeOffscreen(Math.ceil(width * density), Math.ceil(height * density));
    if (!surface) return null;
    try {
      surface.getCanvas().drawPicture(picture);
      surface.flush();
      const snapshot = surface.makeImageSnapshot();
      try {
        return snapshot.makeNonTextureImage();
      } finally {
        snapshot.dispose();
      }
    } finally {
      surface.dispose();
    }
  } finally {
    picture.dispose();
  }
}
