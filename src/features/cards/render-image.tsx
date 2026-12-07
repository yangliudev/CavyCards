import { drawAsPicture, Group, Skia, type SkImage, type SkSurface } from '@shopify/react-native-skia';
import type { ReactElement } from 'react';
import { PixelRatio } from 'react-native';

/**
 * Offscreen surfaces to draw into, one per size, kept for the life of the
 * app. The game draws at a handful of sizes (binder rows, pack cards, pen
 * sprites, the pack), so reusing them saves making and freeing a GPU surface
 * for every drawing.
 *
 * They're never freed on purpose. Skia's canvas wrapper holds its own
 * reference to the surface it came from and lets go of it whenever the
 * garbage collector gets to it; if that's the last reference, the GPU surface
 * is destroyed mid-collection and the app crashes (Skia 2.14 on Android,
 * which this hit after freeing each surface straight after drawing).
 */
const surfaces = new Map<string, SkSurface>();
/** Past this many sizes (window resizing, say), a drawing gets a one-off surface instead. */
const MAX_SURFACES = 8;

function surfaceFor(width: number, height: number): SkSurface | null {
  const key = `${width}x${height}`;
  const kept = surfaces.get(key);
  if (kept) return kept;
  const surface = Skia.Surface.MakeOffscreen(width, height);
  if (surface && surfaces.size < MAX_SURFACES) surfaces.set(key, surface);
  return surface;
}

/**
 * Renders Skia elements laid out in a width × height box (canvas units) into
 * an image at screen resolution, so it can be drawn later as one textured
 * quad. That stays cheap under any transform, perspective included, where
 * the equivalent vector drawing can fall off the GPU's fast paths.
 *
 * Does what Skia's `drawAsImage` does, but on a reused surface, and frees the
 * recording and the GPU snapshot as soon as the image (in ordinary memory) is
 * made. Resolves to null, instead of throwing, when the device has no memory
 * for a surface; callers can try again later.
 */
export async function renderImage(element: ReactElement, width: number, height: number): Promise<SkImage | null> {
  const density = Math.min(PixelRatio.get(), 3);
  const picture = await drawAsPicture(<Group transform={[{ scale: density }]}>{element}</Group>);
  try {
    // From here on nothing awaits, so no other drawing can use the surface midway.
    const surface = surfaceFor(Math.ceil(width * density), Math.ceil(height * density));
    if (!surface) return null;
    const canvas = surface.getCanvas();
    canvas.clear(Skia.Color('transparent'));
    canvas.drawPicture(picture);
    surface.flush();
    const snapshot = surface.makeImageSnapshot();
    try {
      return snapshot.makeNonTextureImage();
    } finally {
      snapshot.dispose();
    }
  } finally {
    picture.dispose();
  }
}
