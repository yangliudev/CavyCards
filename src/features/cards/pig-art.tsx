import {
  Circle,
  DiscretePathEffect,
  Group,
  Oval,
  Path,
  PathOp,
  Rect,
  Skia,
  vec,
  type SkPath,
  type Transforms3d,
  type Vector,
} from '@shopify/react-native-skia';
import { useMemo, type ReactNode } from 'react';

import { seededRandom } from '@/game/random';

import { mix, shade } from './color';
import type { Breed, PigLook, Pose } from './types';

/**
 * A guinea pig drawn from layered vector shapes: body, coat-pattern patches
 * clipped to the coat, hair overlay, then the face. Facing right. A card can
 * show it doing something (a pose); the herd always draws it standing.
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

/** Long hair swept back from behind the ears and trailing past the rump: Silkie, Texel and Coronet. */
const SWEPT_SKIRT =
  'M138 30 C108 16 56 20 30 42 C10 58 -2 86 -3 110 C-4 122 -2 131 1 139 Q10 130 18 138 Q28 128 39 139 Q49 129 60 139 Q70 129 82 139 Q92 129 104 139 Q114 129 126 138 Q136 129 147 135 Q152 130 156 126 C162 106 160 84 154 64 C150 50 146 40 138 30 Z';
/** Locks of hair sweeping back from behind the ears to the ends of the coat. */
const SWEPT_STRANDS = [
  'M138 34 C100 26 46 36 16 72',
  'M142 46 C104 42 52 56 18 102',
  'M146 60 C110 60 64 76 34 128',
  'M150 76 C118 80 88 98 70 132',
  'M153 92 C130 98 112 114 104 134',
  'M155 108 C146 116 140 124 138 132',
].join(' ');

/** A Texel's ringlets, all over its coat. */
const RINGLETS = (() => {
  const rand = seededRandom(17);
  const curls: string[] = [];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 10; col++) {
      const cx = 8 + col * 16 + (row % 2) * 8 + (rand() - 0.5) * 6;
      const cy = 36 + row * 15 + (rand() - 0.5) * 6;
      curls.push(`M${cx - 4} ${cy} C${cx - 4} ${cy - 6} ${cx + 5} ${cy - 6} ${cx + 5} ${cy} C${cx + 5} ${cy + 5} ${cx - 1} ${cy + 5} ${cx} ${cy + 1}`);
    }
  }
  return curls.join(' ');
})();

/** A Coronet's crest: a rosette on top of its head, in front of the ear. */
const CREST_SWIRL = 'M168 36 C168 28 156 28 156 36 C156 42 164 43 165 37';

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
const EYE_CLOSED = 'M159 62 Q166 68 173 62';
const EYE_HAPPY = 'M159 65 Q166 57 173 65';

const OUTLINE = '#5a3b2e';
const PINK_FEET = '#f2c4b5';
const SHADOW = 'rgba(90,60,40,0.16)';

/** The long coat each long-haired breed adds to the body, which also hides its feet. */
const SKIRTS: Partial<Record<Breed, string>> = {
  peruvian: PERUVIAN_SKIRT,
  silkie: SWEPT_SKIRT,
  texel: SWEPT_SKIRT,
  coronet: SWEPT_SKIRT,
};

const coats = new Map<Breed, SkPath>();

/** The coat's outline: the body, and for long-haired breeds its long coat joined on. */
function coatOf(breed: Breed): SkPath {
  const known = coats.get(breed);
  if (known) return known;
  const body = Skia.Path.MakeFromSVGString(PIG_BODY)!;
  const skirt = SKIRTS[breed];
  const coat = skirt ? (Skia.Path.MakeFromOp(body, Skia.Path.MakeFromSVGString(skirt)!, PathOp.Union) ?? body) : body;
  coats.set(breed, coat);
  return coat;
}

interface Patches {
  /** Patches in the accent color, clipped to the coat. */
  accent: SkPath | null;
  /** Patches in the second accent color (tort-and-white). */
  accent2: SkPath | null;
  /** Patches painted back in the base color on top (Dutch blaze). */
  base: SkPath | null;
  /** Fine white hairs (roan). */
  white: SkPath | null;
  /** Short dark hairs among the base color, drawn as strokes (brindle). */
  streaks: SkPath | null;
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
  const streaks = Skia.PathBuilder.Make();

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
    case 'brindle':
      for (let i = 0; i < 110; i++) {
        const x = between(4, 192);
        const y = between(20, 128);
        streaks.moveTo(x, y);
        streaks.lineTo(x + between(-3, 3), y + between(6, 11));
      }
      break;
    case 'self':
      break;
  }

  const done = (b: ReturnType<typeof Skia.PathBuilder.Make>) => (b.isEmpty() ? null : b.build());
  return { accent: done(accent), accent2: done(accent2), base: done(base), white: done(white), streaks: done(streaks) };
}

interface PoseStyle {
  /** Moves the body (coat, hair, ear and face) about `origin`. */
  transform?: Transforms3d;
  origin?: Vector;
  eyes?: 'closed' | 'happy';
  mouthOpen?: boolean;
  /** The ground shadow, if the pose changes it. */
  shadow?: { x: number; width: number; opacity: number };
  /** Drawn under the body, and not moved with it. */
  behind?: (feet: string) => ReactNode;
  /** Drawn over everything, and not moved with the body. */
  effects?: () => ReactNode;
}

const MOTION = { color: OUTLINE, opacity: 0.4 } as const;

/** A small four-pointed sparkle. */
function sparkle(cx: number, cy: number, r: number): string {
  const k = r * 0.28;
  return `M${cx} ${cy - r} Q${cx + k} ${cy - k} ${cx + r} ${cy} Q${cx + k} ${cy + k} ${cx} ${cy + r} Q${cx - k} ${cy + k} ${cx - r} ${cy} Q${cx - k} ${cy - k} ${cx} ${cy - r} Z`;
}

const HEART = 'M0 4 C-6 -2 -12 2 -8 8 L0 15 L8 8 C12 2 6 -2 0 4 Z';

/** How each behavior is drawn: full-art cards are named for these. */
const POSES: Record<Pose, PoseStyle> = {
  // Popcorning: a happy jump straight up, nose high.
  popcorn: {
    transform: [{ translateY: -26 }, { rotate: -0.16 }],
    origin: vec(100, 80),
    shadow: { x: 44, width: 116, opacity: 0.6 },
    effects: () => (
      <>
        <Path
          path="M56 134 Q64 127 72 134 M92 136 Q100 129 108 136 M128 134 Q136 127 144 134"
          color={MOTION.color}
          opacity={MOTION.opacity}
          style="stroke"
          strokeWidth={2.4}
          strokeCap="round"
        />
        <Path path={`${sparkle(26, 30, 9)} ${sparkle(190, 8, 7)} ${sparkle(14, 62, 5)}`} color="#ffd36b" />
      </>
    ),
  },
  // Zoomies: a dash forward, leaning into it, with dust kicked up behind.
  zoomies: {
    transform: [{ translateX: 8 }, { skewX: -0.2 }, { scaleX: 1.04 }],
    origin: vec(100, 124),
    shadow: { x: 24, width: 176, opacity: 1 },
    effects: () => (
      <>
        <Path
          path="M-8 56 L22 56 M-14 76 L14 76 M-6 96 L18 96"
          color={MOTION.color}
          opacity={MOTION.opacity}
          style="stroke"
          strokeWidth={3}
          strokeCap="round"
        />
        <Circle cx={8} cy={120} r={7} color="rgba(170,140,110,0.35)" />
        <Circle cx={-4} cy={112} r={4.5} color="rgba(170,140,110,0.3)" />
      </>
    ),
  },
  // Wheeking: head up, mouth open, calling out.
  wheek: {
    transform: [{ rotate: -0.1 }],
    origin: vec(60, 124),
    mouthOpen: true,
    effects: () => (
      <>
        <Path
          path="M196 40 Q203 48 196 56 M203 30 Q214 48 203 66"
          color="#e58f8f"
          style="stroke"
          strokeWidth={2.6}
          strokeCap="round"
        />
        <Circle cx={186} cy={18} r={4} color={OUTLINE} opacity={0.55} />
        <Path path="M189.5 18 L189.5 4 L197 7" color={OUTLINE} opacity={0.55} style="stroke" strokeWidth={2} strokeCap="round" strokeJoin="round" />
      </>
    ),
  },
  // Rumblestrutting: up on its toes, swaying, with a low rumble.
  rumble: {
    transform: [{ translateY: -8 }, { rotate: 0.05 }],
    origin: vec(100, 124),
    behind: (feet) => (
      <>
        <Rect x={56} y={108} width={12} height={16} color={feet} />
        <Rect x={142} y={106} width={11} height={16} color={feet} />
        <Oval x={50} y={117} width={24} height={10} color={feet} />
        <Oval x={138} y={116} width={20} height={10} color={feet} />
      </>
    ),
    effects: () => (
      <Path
        path="M60 8 q6 -7 12 0 t12 0 t12 0 t12 0 t12 0"
        color={MOTION.color}
        opacity={MOTION.opacity}
        style="stroke"
        strokeWidth={2.4}
        strokeCap="round"
      />
    ),
  },
  // Flopping: stretched out flat and relaxed, back feet out behind.
  flop: {
    transform: [{ scaleX: 1.08 }, { scaleY: 0.76 }],
    origin: vec(100, 124),
    eyes: 'closed',
    shadow: { x: 4, width: 196, opacity: 1 },
    effects: () => (
      <>
        <Oval x={-18} y={110} width={26} height={11} color={PINK_FEET} />
        <Oval x={-12} y={120} width={26} height={11} color={PINK_FEET} />
        <Path path="M-14 112 L-14 118 M-8 122 L-8 128" color={OUTLINE} opacity={0.3} style="stroke" strokeWidth={1.4} strokeCap="round" />
      </>
    ),
  },
  // Purring: eyes shut, content, a little hum around it.
  purr: {
    eyes: 'happy',
    effects: () => (
      <>
        <Path
          path="M198 92 Q204 99 198 106 M205 88 Q213 99 205 110 M6 86 Q0 94 6 102"
          color={MOTION.color}
          opacity={MOTION.opacity}
          style="stroke"
          strokeWidth={2.2}
          strokeCap="round"
        />
        <Group transform={[{ translateX: 112 }, { translateY: 2 }, { scale: 1.1 }]}>
          <Path path={HEART} color="#f07a8a" />
        </Group>
      </>
    ),
  },
};

interface PigArtProps {
  look: PigLook;
  x: number;
  y: number;
  /** Rendered width in canvas units; height is width × 0.7. */
  width: number;
  /** What it's doing; standing if not given. */
  pose?: Pose;
}

export function PigArt({ look, x, y, width, pose }: PigArtProps) {
  const patches = useMemo(() => buildPatches(look), [look]);
  const { breed, pattern, base, accent } = look;
  const coat = coatOf(breed);
  const longHair = SKIRTS[breed] !== undefined;
  const style = pose ? POSES[pose] : null;

  const pointColored = pattern === 'dutch' || pattern === 'himalayan' || pattern === 'tortoiseshell';
  const earColor = pointColored ? shade(accent, 0.1) : shade(base, 0.18);
  const feetColor = pattern === 'himalayan' ? accent : breed === 'skinny' ? shade(base, 0.12) : PINK_FEET;
  const hairShade = shade(base, 0.35);
  const shadow = style?.shadow ?? { x: 18, width: 168, opacity: 1 };

  const scale = width / PIG_DESIGN_WIDTH;

  return (
    <Group transform={[{ translateX: x }, { translateY: y }, { scale }]}>
      <Oval x={shadow.x} y={116} width={shadow.width} height={16} color={SHADOW} opacity={shadow.opacity} />
      {style?.behind?.(feetColor)}

      <Group transform={style?.transform} origin={style?.origin}>
        {!longHair && !style?.behind && (
          <>
            <Oval x={50} y={116} width={24} height={11} color={feetColor} />
            <Oval x={140} y={115} width={20} height={11} color={feetColor} />
          </>
        )}

        {/* Coat: base fill plus pattern patches, all clipped to the coat outline. */}
        <Group clip={coat}>
          <Rect x={-20} y={0} width={PIG_DESIGN_WIDTH + 40} height={PIG_DESIGN_HEIGHT} color={base} />
          {patches.accent && <Path path={patches.accent} color={accent} />}
          {patches.accent2 && <Path path={patches.accent2} color={look.accent2 ?? accent} />}
          {patches.base && <Path path={patches.base} color={base} />}
          {patches.white && <Path path={patches.white} color="rgba(255,255,255,0.85)" />}
          {patches.streaks && (
            <Path path={patches.streaks} color={accent} opacity={0.8} style="stroke" strokeWidth={2.2} strokeCap="round" />
          )}
        </Group>

        <HairOverlay breed={breed} coat={coat} base={base} hairShade={hairShade} accent={accent} />

        <Path path={PIG_EAR} color={earColor} />
        <Path path={PIG_EAR} color={OUTLINE} style="stroke" strokeWidth={2.2} strokeJoin="round" />

        {/* Face */}
        <Oval x={160} y={78} width={22} height={12} color="#f59e9e" opacity={0.45} />
        {style?.eyes ? (
          <Path
            path={style.eyes === 'closed' ? EYE_CLOSED : EYE_HAPPY}
            color="#2a1b17"
            style="stroke"
            strokeWidth={3}
            strokeCap="round"
          />
        ) : (
          <>
            <Circle cx={166} cy={62} r={6} color="#2a1b17" />
            <Circle cx={168} cy={59.5} r={2} color="white" />
          </>
        )}
        <Oval x={186} y={76} width={7} height={6} color="#9c5b4b" />
        {style?.mouthOpen ? (
          <Oval x={180} y={85} width={9} height={8} color="#6b3b32" />
        ) : (
          <Path path={MOUTH} color={OUTLINE} style="stroke" strokeWidth={1.6} strokeCap="round" />
        )}
        <Path path={WHISKERS} color={OUTLINE} style="stroke" strokeWidth={0.9} strokeCap="round" opacity={0.35} />
      </Group>

      {style?.effects?.()}
    </Group>
  );
}

function HairOverlay({
  breed,
  coat,
  base,
  hairShade,
  accent,
}: {
  breed: Breed;
  coat: SkPath;
  base: string;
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
    case 'silkie':
      return (
        <>
          <Path path={SWEPT_STRANDS} color={hairShade} style="stroke" strokeWidth={1.8} strokeCap="round" opacity={0.5} />
          <Path path={coat} color={OUTLINE} style="stroke" strokeWidth={2.4} strokeJoin="round" />
        </>
      );
    case 'texel':
      return (
        <>
          <Group clip={coat}>
            <Path path={RINGLETS} color={hairShade} style="stroke" strokeWidth={1.8} strokeCap="round" opacity={0.5} />
          </Group>
          <Path path={coat} color={OUTLINE} style="stroke" strokeWidth={2.4} strokeJoin="round">
            <DiscretePathEffect length={5} deviation={3.2} seed={17} />
          </Path>
        </>
      );
    case 'coronet':
      return (
        <>
          <Path path={SWEPT_STRANDS} color={hairShade} style="stroke" strokeWidth={1.8} strokeCap="round" opacity={0.5} />
          <Path path={coat} color={OUTLINE} style="stroke" strokeWidth={2.4} strokeJoin="round" />
          <Circle cx={162} cy={35} r={12} color={mix(base, '#ffffff', 0.45)} />
          <Path path={CREST_SWIRL} color={hairShade} style="stroke" strokeWidth={2} strokeCap="round" />
          <Circle cx={162} cy={35} r={12} color={OUTLINE} style="stroke" strokeWidth={2}>
            <DiscretePathEffect length={4} deviation={1.8} seed={23} />
          </Circle>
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
