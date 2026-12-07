import {
  BlurMask,
  Group,
  ImageShader,
  Path,
  Rect,
  RoundedRect,
  Shader,
  Skia,
  vec,
  type SkImage,
} from '@shopify/react-native-skia';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { CARD_SAMPLING, type Tilt } from '@/features/cards/card-view';
import { getHoloEffect } from '@/features/cards/foil-shaders';
import { renderImage } from '@/features/cards/render-image';
import { skiaFont, type FontWeight } from '@/features/fonts/fonts';
import type { PackDesign } from '@/game/card-set';

import type { PackLayout } from './layout';
import { PackLabel, packRadius, PackWrapper, TEAR_LINE, tearZigzag, type PackFonts } from './pack-art';
import { clamp01, easeIn, easeOut } from './motion';

const MAX_TILT = 0.2;

/** The pack's fonts, the title shrunk to fit if the set's name is long. */
export function packFonts(w: number, title: string): PackFonts {
  const font = (size: number, weight: FontWeight) => skiaFont(weight, size);
  let titleFont = font(w * 0.105, 'bold');
  const titleW = titleFont.measureText(title).width;
  if (titleW > w * 0.86) titleFont = font((w * 0.105 * w * 0.86) / titleW, 'bold');
  return { title: titleFont, brand: font(w * 0.052, 'semibold'), small: font(w * 0.05, 'medium') };
}

interface SealedPackProps {
  layout: PackLayout;
  /** How the set's packs look. */
  design: PackDesign;
  /** Cards per pack, printed on it. */
  packSize: number;
  tilt: SharedValue<Tilt>;
  clock: SharedValue<number>;
  /** 0..1 how far the strip has been torn along. */
  tear: SharedValue<number>;
  /** 0..1 after the tear completes: strip flies off, pack drops away. */
  opened: SharedValue<number>;
  /** Draw the static artwork from a pre-rendered image instead of vectors. */
  cachedArt: boolean;
  /** 0..1 while a pack holding something special builds up before it opens: it shakes and glows. */
  charge: SharedValue<number>;
  /** The glow's color: the best card's finish, or gold for a lucky pack. */
  chargeColor: SharedValue<string>;
}

export function SealedPack({ layout, design, packSize, tilt, clock, tear, opened, cachedArt, charge, chargeColor }: SealedPackProps) {
  const { packW: w, packH: h, stageX, stageY, height: screenH } = layout;
  const cutY = h * TEAR_LINE;
  const radius = packRadius(w);

  const fonts = useMemo(() => packFonts(w, design.title), [w, design.title]);
  const zigzag = useMemo(() => tearZigzag(w, cutY), [w, cutY]);
  const bodyClip = useMemo(() => Skia.XYWHRect(0, cutY, w, h - cutY), [cutY, w, h]);
  const stripClip = useMemo(() => Skia.XYWHRect(0, 0, w, cutY), [cutY, w]);

  const [art, setArt] = useState<{ wrapper: SkImage | null; label: SkImage | null } | null>(null);
  useEffect(() => {
    if (!cachedArt) return;
    let cancelled = false;
    Promise.all([
      renderImage(<PackWrapper design={design} w={w} h={h} />, w, h),
      renderImage(<PackLabel design={design} w={w} h={h} fonts={fonts} packSize={packSize} />, w, h),
    ]).then(([wrapper, label]) => {
      if (!cancelled) setArt({ wrapper, label });
    });
    return () => {
      cancelled = true;
    };
  }, [cachedArt, w, h, fonts, design, packSize]);
  const images = cachedArt ? art : null;

  const packTransform = useDerivedValue(() => {
    const o = opened.get();
    const fall = easeIn(clamp01((o - 0.15) / 0.6));
    const t = tilt.get();
    const time = clock.get();
    const bob = Math.sin(time / 700) * 5 * (1 - o);
    // The shake grows as the charge builds, and stops once the pack opens.
    const c = charge.get() * (1 - clamp01(o / 0.15));
    const shakeX = Math.sin(time / 17) * w * 0.02 * c;
    const shakeTurn = Math.sin(time / 23) * 0.05 * c;
    return [
      { translateX: stageX - w / 2 + shakeX },
      { translateY: stageY - h / 2 + bob + fall * screenH * 0.75 },
      { scale: o >= 1 ? 0 : 1 },
      { perspective: 1000 },
      { rotateY: t.x * MAX_TILT },
      { rotateX: -t.y * MAX_TILT },
      { rotate: fall * 0.25 + shakeTurn },
    ];
  });
  const glowOpacity = useDerivedValue(() => charge.get() * 0.9);
  const glowBlur = w * 0.08;
  const packOpacity = useDerivedValue(() => 1 - clamp01((opened.get() - 0.45) / 0.4));

  const stripTransform = useDerivedValue(() => {
    const fly = easeOut(clamp01(opened.get() / 0.35));
    return [
      { translateX: w * 0.55 * fly },
      { translateY: -h * 0.5 * fly },
      // Lifts from its left end while tearing, as if peeling toward the right.
      { rotate: -tear.get() * 0.08 - fly * 0.7 },
    ];
  });
  const stripOpacity = useDerivedValue(() => 1 - clamp01(opened.get() / 0.35));

  const foilUniforms = useDerivedValue(() => {
    const t = tilt.get();
    return { uSize: [w, h], uRadius: radius, uTilt: [t.x, t.y], uTime: clock.get() / 1000, uStrength: 0.9 };
  });

  // Cached art as a textured rect covering one region (strip or body), or the vector art clipped to it.
  const layer = (image: SkImage | null | undefined, y: number, height: number, vector: ReactNode) =>
    image ? (
      <Rect x={0} y={y} width={w} height={height}>
        <ImageShader image={image} x={0} y={0} width={w} height={h} fit="fill" sampling={CARD_SAMPLING} />
      </Rect>
    ) : (
      <Group clip={y === 0 ? stripClip : bodyClip}>{vector}</Group>
    );

  // Wrapper, then foil, then the printed label on top (the label never reaches the strip).
  const region = (y: number, height: number) => (
    <>
      {layer(images?.wrapper, y, height, <PackWrapper design={design} w={w} h={h} />)}
      <Rect x={0} y={y} width={w} height={height}>
        <Shader source={getHoloEffect()} uniforms={foilUniforms} />
      </Rect>
      {y > 0 && layer(images?.label, y, height, <PackLabel design={design} w={w} h={h} fonts={fonts} packSize={packSize} />)}
    </>
  );

  return (
    <Group transform={packTransform} origin={vec(w / 2, h / 2)} opacity={packOpacity}>
      <Group opacity={glowOpacity}>
        <RoundedRect x={-w * 0.04} y={-w * 0.04} width={w * 1.08} height={h + w * 0.08} r={radius * 2} color={chargeColor}>
          <BlurMask blur={glowBlur} style="normal" />
        </RoundedRect>
      </Group>
      {region(cutY, h - cutY)}
      <Group transform={stripTransform} origin={vec(w, cutY)} opacity={stripOpacity}>
        {region(0, cutY)}
      </Group>
      <Path path={zigzag} color="white" style="stroke" strokeWidth={3} strokeJoin="round" end={tear} />
    </Group>
  );
}

export { TEAR_LINE };
