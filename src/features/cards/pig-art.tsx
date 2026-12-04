import {
  Circle,
  DiscretePathEffect,
  Group,
  Oval,
  Path,
  Rect,
  Skia,
  type SkPath,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';

import { seededRandom } from '@/game/random';

import { shade } from './color';
import type { PigLook } from './types';

/**
 * A guinea pig drawn from layered vector shapes: body, coat-pattern patches
 * clipped to the coat, hair overlay, then the face. Facing right.
 *
 * All coordinates are in a 200 × 140 design box; `width` scales it.
 */

export const PIG_DESIGN_WIDTH = 200;
export const PIG_DESIGN_HEIGHT = 140;

export const PIG_BODY =
  'M34 118 C8 114 4 66 36 44 C64 24 118 18 150 32 C176 43 194 62 193 82 C192 100 176 114 154 118 C116 125 66 125 34 118 Z';
export const PIG_EAR = 'M128 38 C124 18 150 14 156 30 C152 40 138 44 128 38 Z';

const PERUVIAN_SKIRT =
  'M30 52 C60 22 120 14 156 30 C150 44 150 60 160 74 C168 96 172 112 166 130 C158 138 150 130 142 138 C132 130 122 140 112 133 C102 141 90 131 80 139 C70 131 58 141 48 133 C36 140 22 132 18 120 C6 100 10 70 30 52 Z';
const PERUVIAN_FORELOCK = 'M138 30 C158 16 186 28 191 48 C178 40 162 40 148 44 Z';
const PERUVIAN_STRANDS = [40, 62, 84, 106, 128, 148]
  .map((x) => `M${x} ${38 - (x > 120 ? 6 : 0)} C${x - 8} 70 ${x + 6} 100 ${x - 3} 134`)
  .join(' ');

const ROSETTES = [
  [62, 64],
  [98, 46],
  [86, 94],
  [124, 72],
]
  .map(([cx, cy]) => `M${cx + 7} ${cy} C${cx + 7} ${cy - 9} ${cx - 8} ${cy - 9} ${cx - 8} ${cy} C${cx - 8} ${cy + 7} ${cx + 4} ${cy + 7} ${cx + 3} ${cy + 1}`)
  .join(' ');

const SKINNY_WRINKLES = 'M136 54 C141 64 141 76 136 88 M145 52 C150 64 150 78 145 92';
const MOUTH = 'M189 86 Q186 91 181 88';
const WHISKERS = 'M184 83 L201 78 M184 86 L201 89';

const OUTLINE = '#5a3b2e';
const PINK_FEET = '#f2c4b5';

interface Patches {
  /** Patches in the accent color, clipped to the coat. */
  accent: SkPath | null;
  /** Patches in the second accent color (tort-and-white). */
  accent2: SkPath | null;
  /** Patches painted back in the base color on top (Dutch blaze). */
  base: SkPath | null;
  /** Fine white hairs (roan). */
  white: SkPath | null;
}

function buildPatches(look: PigLook): Patches {
  const rand = seededRandom(look.seed);
  const between = (lo: number, hi: number) => lo + (hi - lo) * rand();
  const oval = (b: ReturnType<typeof Skia.PathBuilder.Make>, x: number, y: number, w: number, h: number) =>
    b.addOval(Skia.XYWHRect(x, y, w, h));

  const accent = Skia.PathBuilder.Make();
  const accent2 = Skia.PathBuilder.Make();
  const base = Skia.PathBuilder.Make();
  const white = Skia.PathBuilder.Make();

  switch (look.pattern) {
    case 'dutch':
      oval(accent, -30, 10, 132, 140); // rear
      oval(accent, 124, 14, 72, 74); // head and cheek
      oval(base, 176, 30, 30, 80); // white blaze down the face
      break;
    case 'himalayan':
      oval(accent, 176, 64, 34, 30); // nose smudge
      break;
    case 'tortoiseshell':
      for (let i = 0; i < 5; i++) {
        oval(accent, between(14, 160), between(26, 104), between(30, 54), between(26, 44));
      }
      break;
    case 'tortAndWhite':
      for (let i = 0; i < 6; i++) {
        oval(i % 2 === 0 ? accent : accent2, between(10, 160), between(24, 104), between(34, 56), between(28, 46));
      }
      break;
    case 'roan':
      for (let i = 0; i < 80; i++) {
        white.addCircle(between(16, 148), between(28, 122), between(1.1, 2.2));
      }
      break;
    case 'dalmatian':
      for (let i = 0; i < 22; i++) {
        accent.addCircle(between(12, 186), between(26, 120), between(3, 6.5));
      }
      break;
    case 'agouti':
      oval(accent, 24, 100, 150, 44); // lighter belly
      for (let i = 0; i < 120; i++) {
        accent.addCircle(between(8, 190), between(22, 104), between(0.8, 1.4));
      }
      break;
    case 'self':
      break;
  }

  const done = (b: ReturnType<typeof Skia.PathBuilder.Make>) => (b.isEmpty() ? null : b.build());
  return { accent: done(accent), accent2: done(accent2), base: done(base), white: done(white) };
}

interface PigArtProps {
  look: PigLook;
  x: number;
  y: number;
  /** Rendered width in canvas units; height is width × 0.7. */
  width: number;
}

export function PigArt({ look, x, y, width }: PigArtProps) {
  const patches = useMemo(() => buildPatches(look), [look]);
  const { breed, pattern, base, accent } = look;
  const isPeruvian = breed === 'peruvian';
  const coat = isPeruvian ? `${PIG_BODY} ${PERUVIAN_SKIRT}` : PIG_BODY;

  const pointColored = pattern === 'dutch' || pattern === 'himalayan' || pattern === 'tortoiseshell';
  const earColor = pointColored ? shade(accent, 0.1) : shade(base, 0.18);
  const feetColor = pattern === 'himalayan' ? accent : breed === 'skinny' ? shade(base, 0.12) : PINK_FEET;
  const hairShade = shade(base, 0.35);

  const scale = width / PIG_DESIGN_WIDTH;

  return (
    <Group transform={[{ translateX: x }, { translateY: y }, { scale }]}>
      <Oval x={18} y={116} width={168} height={16} color="rgba(90,60,40,0.16)" />

      {!isPeruvian && (
        <>
          <Oval x={50} y={116} width={24} height={11} color={feetColor} />
          <Oval x={140} y={115} width={20} height={11} color={feetColor} />
        </>
      )}

      {/* Coat: base fill plus pattern patches, all clipped to the coat outline. */}
      <Group clip={coat}>
        <Rect x={0} y={0} width={PIG_DESIGN_WIDTH} height={PIG_DESIGN_HEIGHT} color={base} />
        {patches.accent && <Path path={patches.accent} color={accent} />}
        {patches.accent2 && <Path path={patches.accent2} color={look.accent2 ?? accent} />}
        {patches.base && <Path path={patches.base} color={base} />}
        {patches.white && <Path path={patches.white} color="rgba(255,255,255,0.85)" />}
      </Group>

      <HairOverlay breed={breed} coat={coat} hairShade={hairShade} accent={accent} />

      <Path path={PIG_EAR} color={earColor} />
      <Path path={PIG_EAR} color={OUTLINE} style="stroke" strokeWidth={2.2} strokeJoin="round" />

      {/* Face */}
      <Oval x={160} y={78} width={22} height={12} color="#f59e9e" opacity={0.45} />
      <Circle cx={166} cy={62} r={6} color="#2a1b17" />
      <Circle cx={168} cy={59.5} r={2} color="white" />
      <Oval x={186} y={76} width={7} height={6} color="#9c5b4b" />
      <Path path={MOUTH} color={OUTLINE} style="stroke" strokeWidth={1.6} strokeCap="round" />
      <Path path={WHISKERS} color={OUTLINE} style="stroke" strokeWidth={0.9} strokeCap="round" opacity={0.35} />
    </Group>
  );
}

function HairOverlay({
  breed,
  coat,
  hairShade,
  accent,
}: {
  breed: PigLook['breed'];
  coat: string;
  hairShade: string;
  accent: string;
}) {
  switch (breed) {
    case 'teddy':
      return (
        <Path path={coat} color={OUTLINE} style="stroke" strokeWidth={2.6} strokeJoin="round">
          <DiscretePathEffect length={4} deviation={2.4} seed={7} />
        </Path>
      );
    case 'abyssinian':
      return (
        <>
          <Path path={ROSETTES} color={hairShade} style="stroke" strokeWidth={2} strokeCap="round" opacity={0.6} />
          <Path path={coat} color={OUTLINE} style="stroke" strokeWidth={2.4} strokeJoin="round">
            <DiscretePathEffect length={8} deviation={3.5} seed={3} />
          </Path>
        </>
      );
    case 'peruvian':
      return (
        <>
          <Path path={PERUVIAN_STRANDS} color={hairShade} style="stroke" strokeWidth={1.6} strokeCap="round" opacity={0.35} />
          <Path path={coat} color={OUTLINE} style="stroke" strokeWidth={2.4} strokeJoin="round">
            <DiscretePathEffect length={10} deviation={1.8} seed={11} />
          </Path>
          <Path path={PERUVIAN_FORELOCK} color={accent} />
          <Path path={PERUVIAN_FORELOCK} color={OUTLINE} style="stroke" strokeWidth={2} strokeJoin="round" />
        </>
      );
    case 'skinny':
      return (
        <>
          <Path path={coat} color={OUTLINE} style="stroke" strokeWidth={2.2} strokeJoin="round" />
          <Path path={SKINNY_WRINKLES} color={hairShade} style="stroke" strokeWidth={1.6} strokeCap="round" opacity={0.45} />
          <Circle cx={185} cy={72} r={6} color={accent} opacity={0.8}>
            <DiscretePathEffect length={3} deviation={1.5} seed={5} />
          </Circle>
        </>
      );
    case 'american':
      return <Path path={coat} color={OUTLINE} style="stroke" strokeWidth={2.6} strokeJoin="round" />;
  }
}
