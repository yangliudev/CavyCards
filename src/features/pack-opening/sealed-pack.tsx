import {
  BlurMask,
  Circle,
  DashPathEffect,
  Group,
  ImageShader,
  LinearGradient,
  matchFont,
  Path,
  Rect,
  RoundedRect,
  Shader,
  Skia,
  Text,
  vec,
  type SkFont,
  type SkImage,
} from '@shopify/react-native-skia';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { CARD_SAMPLING, type Tilt } from '@/features/cards/card-view';
import { getHoloEffect } from '@/features/cards/foil-shaders';
import { PigArt } from '@/features/cards/pig-art';
import { renderImage } from '@/features/cards/render-image';
import type { PigLook } from '@/features/cards/types';

import type { PackLayout } from './layout';
import { clamp01, easeIn, easeOut } from './motion';

/** Where the tear line sits, as a fraction of pack height. */
export const TEAR_LINE = 0.11;

const MASCOT: PigLook = { breed: 'american', pattern: 'dutch', base: '#fff8f0', accent: '#d9822b', seed: 1 };
const WRAPPER = ['#f9cfdc', '#fbe3c9', '#d3ecd9'];
const CRIMP = 'rgba(90,59,46,0.13)';
const MAX_TILT = 0.2;
const FONT_FAMILY = Platform.select({ ios: 'Helvetica Neue', default: 'sans-serif' });

const packRadius = (w: number) => w * 0.05;

function tearZigzag(w: number, cutY: number): string {
  let d = `M${(w * 0.03).toFixed(1)} ${cutY.toFixed(1)} `;
  let up = true;
  for (let x = w * 0.03 + 6; x <= w * 0.97; x += 6) {
    d += `L${x.toFixed(1)} ${(cutY + (up ? -2.5 : 2.5)).toFixed(1)} `;
    up = !up;
  }
  return d;
}

interface PackFonts {
  title: SkFont;
  small: SkFont;
}

/** Foil wrapper: gradient, crimped ends and the dashed tear guide. No hooks, so it can render offscreen. */
function WrapperArt({ w, h }: { w: number; h: number }) {
  const radius = packRadius(w);
  let crimps = '';
  for (let x = radius; x < w - radius; x += 5) {
    crimps += `M${x.toFixed(1)} 0 L${x.toFixed(1)} ${(h * 0.07).toFixed(1)} M${x.toFixed(1)} ${(h * 0.93).toFixed(1)} L${x.toFixed(1)} ${h.toFixed(1)} `;
  }
  return (
    <Group>
      <RoundedRect x={0} y={0} width={w} height={h} r={radius}>
        <LinearGradient start={vec(0, 0)} end={vec(w * 0.3, h)} colors={WRAPPER} />
      </RoundedRect>
      <Path path={crimps} color={CRIMP} style="stroke" strokeWidth={1.5} />
      <Path path={tearZigzag(w, h * TEAR_LINE)} color="rgba(255,255,255,0.95)" style="stroke" strokeWidth={2}>
        <DashPathEffect intervals={[5, 5]} />
      </Path>
    </Group>
  );
}

/** Printed label that sits on top of the foil: title, mascot emblem, subtitle. */
function LabelArt({ w, h, fonts }: { w: number; h: number; fonts: PackFonts }) {
  const title = 'CAVY CARDS';
  const subtitle = 'Series 1 · 5 cards';
  const titleW = fonts.title.measureText(title).width;
  const subtitleW = fonts.small.measureText(subtitle).width;
  return (
    <Group>
      <Text x={(w - titleW) / 2} y={h * 0.21} text={title} font={fonts.title} color="#5a3b2e" />
      <Circle cx={w / 2} cy={h * 0.5} r={w * 0.32} color="#fff7ec" />
      <Circle cx={w / 2} cy={h * 0.5} r={w * 0.32} color="#e8c9a8" style="stroke" strokeWidth={3} />
      <PigArt look={MASCOT} x={w / 2 - w * 0.25} y={h * 0.5 - w * 0.2} width={w * 0.5} />
      <Text x={(w - subtitleW) / 2} y={h * 0.86} text={subtitle} font={fonts.small} color="#8a6f5c" />
    </Group>
  );
}

interface SealedPackProps {
  layout: PackLayout;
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

export function SealedPack({ layout, tilt, clock, tear, opened, cachedArt, charge, chargeColor }: SealedPackProps) {
  const { packW: w, packH: h, stageX, stageY, height: screenH } = layout;
  const cutY = h * TEAR_LINE;
  const radius = packRadius(w);

  const fonts = useMemo<PackFonts>(
    () => ({
      title: matchFont({ fontFamily: FONT_FAMILY, fontSize: w * 0.1, fontWeight: 'bold' }),
      small: matchFont({ fontFamily: FONT_FAMILY, fontSize: w * 0.05, fontWeight: 'normal' }),
    }),
    [w],
  );
  const zigzag = useMemo(() => tearZigzag(w, cutY), [w, cutY]);
  const bodyClip = useMemo(() => Skia.XYWHRect(0, cutY, w, h - cutY), [cutY, w, h]);
  const stripClip = useMemo(() => Skia.XYWHRect(0, 0, w, cutY), [cutY, w]);

  const [art, setArt] = useState<{ wrapper: SkImage | null; label: SkImage | null } | null>(null);
  useEffect(() => {
    if (!cachedArt) return;
    let cancelled = false;
    Promise.all([
      renderImage(<WrapperArt w={w} h={h} />, w, h),
      renderImage(<LabelArt w={w} h={h} fonts={fonts} />, w, h),
    ]).then(([wrapper, label]) => {
      if (!cancelled) setArt({ wrapper, label });
    });
    return () => {
      cancelled = true;
    };
  }, [cachedArt, w, h, fonts]);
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
      {layer(images?.wrapper, y, height, <WrapperArt w={w} h={h} />)}
      <Rect x={0} y={y} width={w} height={height}>
        <Shader source={getHoloEffect()} uniforms={foilUniforms} />
      </Rect>
      {y > 0 && layer(images?.label, y, height, <LabelArt w={w} h={h} fonts={fonts} />)}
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
