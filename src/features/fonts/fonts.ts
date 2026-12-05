import {
  Fredoka_400Regular,
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
} from '@expo-google-fonts/fredoka';
import { FontHinting, loadData, matchFont, Skia, type SkFont, type SkTypeface } from '@shopify/react-native-skia';
import { loadAsync } from 'expo-font';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/*
 * The app's typeface: Fredoka, rounded and friendly, and easy to read at
 * small sizes. React Native text and Skia (cards, packs) both use it.
 *
 * Each weight is its own family name, picked with `fontFamily` and no
 * `fontWeight`. That renders the right weight on every Android version;
 * one family with several weights only works from Android 10 up.
 *
 * Fredoka has no emoji or symbols such as ● ♥ ✓. React Native text falls
 * back to the system font for those, but Skia can't: keep text drawn with
 * `skiaFont` to letters, digits and simple punctuation.
 */

export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold';

const FILES: Record<FontWeight, number> = {
  regular: Fredoka_400Regular,
  medium: Fredoka_500Medium,
  semibold: Fredoka_600SemiBold,
  bold: Fredoka_700Bold,
};

/** Family names for React Native styles: `{ fontFamily: Font.bold }`. */
export const Font: Record<FontWeight, string> = {
  regular: 'Fredoka-Regular',
  medium: 'Fredoka-Medium',
  semibold: 'Fredoka-SemiBold',
  bold: 'Fredoka-Bold',
};

const WEIGHTS = Object.keys(FILES) as FontWeight[];
const typefaces: Partial<Record<FontWeight, SkTypeface>> = {};

async function loadSkiaTypeface(weight: FontWeight) {
  const typeface = await loadData(FILES[weight], (data) => Skia.Typeface.MakeFreeTypeFaceFromData(data));
  if (typeface) typefaces[weight] = typeface;
}

let loading: Promise<void> | null = null;

/** Loads every weight for React Native and for Skia, once. */
export function loadFonts(): Promise<void> {
  loading ??= Promise.all([
    loadAsync(Object.fromEntries(WEIGHTS.map((w) => [Font[w], FILES[w]]))),
    ...WEIGHTS.map(loadSkiaTypeface),
  ]).then(() => undefined);
  return loading;
}

/**
 * True once the fonts are ready, or have failed to load (text then falls back
 * to the system font rather than the app never starting).
 */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    loadFonts()
      .catch((error) => console.warn('Fonts failed to load; using the system font.', error))
      .finally(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
    };
  }, []);
  return ready;
}

const FALLBACK_FAMILY = Platform.select({ ios: 'Helvetica Neue', default: 'sans-serif' });

/**
 * A Skia font of the app's typeface. Glyphs are placed at fractional
 * positions and unhinted, so small text on a card keeps even letter spacing
 * when the card is drawn smaller or larger than it was rendered.
 */
export function skiaFont(weight: FontWeight, size: number): SkFont {
  const typeface = typefaces[weight];
  return tuned(
    typeface
      ? Skia.Font(typeface, size)
      : matchFont({ fontFamily: FALLBACK_FAMILY, fontSize: size, fontWeight: weight === 'regular' ? 'normal' : 'bold' }),
  );
}

/** `font`, made smaller if it has to be for `text` to fit in `maxWidth`. */
export function fitFont(font: SkFont, text: string, maxWidth: number): SkFont {
  const width = font.measureText(text).width;
  if (width <= maxWidth) return font;
  return tuned(Skia.Font(font.getTypeface() ?? undefined, (font.getSize() * maxWidth) / width));
}

function tuned(font: SkFont): SkFont {
  font.setSubpixel(true);
  font.setLinearMetrics(true);
  font.setHinting(FontHinting.None);
  return font;
}
