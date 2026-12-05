import {
  Circle,
  DashPathEffect,
  Group,
  LinearGradient,
  Oval,
  Path,
  RoundedRect,
  Skia,
  Text,
  vec,
  type SkFont,
} from '@shopify/react-native-skia';
import type { ReactNode } from 'react';

import { PigArt } from '@/features/cards/pig-art';
import type { PigLook } from '@/features/cards/types';
import type { PackArtKind, PackDesign } from '@/game/card-set';

/*
 * A set's pack: the foil wrapper in the set's colors and the printed label,
 * with the brand, the set's name and its own illustration. Each set brings
 * its own illustration (`PackDesign.art`); add one here for a new set.
 *
 * No hooks, so these can render offscreen into an image.
 */

/** Where the tear line sits, as a fraction of pack height. */
export const TEAR_LINE = 0.11;

const CRIMP = 'rgba(90,59,46,0.13)';

export interface PackFonts {
  title: SkFont;
  brand: SkFont;
  small: SkFont;
}

export const packRadius = (w: number) => w * 0.05;

export function tearZigzag(w: number, cutY: number): string {
  let d = `M${(w * 0.03).toFixed(1)} ${cutY.toFixed(1)} `;
  let up = true;
  for (let x = w * 0.03 + 6; x <= w * 0.97; x += 6) {
    d += `L${x.toFixed(1)} ${(cutY + (up ? -2.5 : 2.5)).toFixed(1)} `;
    up = !up;
  }
  return d;
}

/** Foil wrapper: the set's colors, crimped ends and the dashed tear guide. */
export function PackWrapper({ design, w, h }: { design: PackDesign; w: number; h: number }) {
  const radius = packRadius(w);
  let crimps = '';
  for (let x = radius; x < w - radius; x += 5) {
    crimps += `M${x.toFixed(1)} 0 L${x.toFixed(1)} ${(h * 0.07).toFixed(1)} M${x.toFixed(1)} ${(h * 0.93).toFixed(1)} L${x.toFixed(1)} ${h.toFixed(1)} `;
  }
  return (
    <Group>
      <RoundedRect x={0} y={0} width={w} height={h} r={radius}>
        <LinearGradient start={vec(0, 0)} end={vec(w * 0.3, h)} colors={[...design.wrapper]} />
      </RoundedRect>
      <Path path={crimps} color={CRIMP} style="stroke" strokeWidth={1.5} />
      <Path path={tearZigzag(w, h * TEAR_LINE)} color="rgba(255,255,255,0.95)" style="stroke" strokeWidth={2}>
        <DashPathEffect intervals={[5, 5]} />
      </Path>
    </Group>
  );
}

/** The printed label over the foil: brand, the set's name, its illustration and the small print. */
export function PackLabel({
  design,
  w,
  h,
  fonts,
  packSize,
}: {
  design: PackDesign;
  w: number;
  h: number;
  fonts: PackFonts;
  packSize: number;
}) {
  const brand = 'CAVY CARDS';
  const subtitle = `${design.subtitle} · ${packSize} cards`;
  const centered = (text: string, font: SkFont) => (w - font.measureText(text).width) / 2;
  const scene = { x: w * 0.1, y: h * 0.31, w: w * 0.8, h: w * 0.68 };
  const Illustration = ILLUSTRATIONS[design.art];
  return (
    <Group>
      <Text x={centered(brand, fonts.brand)} y={h * 0.19} text={brand} font={fonts.brand} color={design.ink} opacity={0.7} />
      <Text x={centered(design.title, fonts.title)} y={h * 0.27} text={design.title} font={fonts.title} color={design.ink} />
      <RoundedRect x={scene.x} y={scene.y} width={scene.w} height={scene.h} r={w * 0.07} color={design.emblem.fill} />
      <Group clip={Skia.RRectXY(Skia.XYWHRect(scene.x, scene.y, scene.w, scene.h), w * 0.07, w * 0.07)}>
        <Illustration {...scene} />
      </Group>
      <RoundedRect
        x={scene.x}
        y={scene.y}
        width={scene.w}
        height={scene.h}
        r={w * 0.07}
        color={design.emblem.ring}
        style="stroke"
        strokeWidth={3}
      />
      <Text x={centered(subtitle, fonts.small)} y={h * 0.86} text={subtitle} font={fonts.small} color={design.ink} opacity={0.75} />
    </Group>
  );
}

interface SceneBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const HEART = 'M0 4 C-6 -2 -12 2 -8 8 L0 15 L8 8 C12 2 6 -2 0 4 Z';

/** A guinea pig in the scene, facing right or (mirrored) left. */
function ScenePig({ look, x, y, width, facing = 1 }: { look: PigLook; x: number; y: number; width: number; facing?: 1 | -1 }) {
  return (
    <Group transform={[{ scaleX: facing }]} origin={vec(x + width / 2, 0)}>
      <PigArt look={look} x={x} y={y} width={width} />
    </Group>
  );
}

const HERD: Record<'left' | 'right' | 'front', PigLook> = {
  left: { breed: 'abyssinian', pattern: 'tortoiseshell', base: '#c8743b', accent: '#3a2a22', seed: 18 },
  right: { breed: 'peruvian', pattern: 'dutch', base: '#fff8f0', accent: '#b5651d', seed: 41 },
  front: { breed: 'american', pattern: 'dutch', base: '#fff8f0', accent: '#d9822b', seed: 1 },
};

/** Set 1: three guinea pigs of different breeds meeting in the hay, under a warm sky. */
function MeetTheHerdArt({ x, y, w, h }: SceneBox) {
  const ground = y + h * 0.7;
  const back = w * 0.4;
  const front = w * 0.52;
  const hay = Skia.PathBuilder.Make();
  for (let i = 0; i < 26; i++) {
    const hx = x + ((i * 37) % 100) / 100 * w;
    const hy = ground + h * 0.06 + ((i * 53) % 100) / 100 * h * 0.22;
    hay.moveTo(hx, hy);
    hay.lineTo(hx + w * 0.05, hy - h * 0.02);
  }
  return (
    <>
      <RoundedRect x={x} y={y} width={w} height={h} r={0}>
        <LinearGradient start={vec(0, y)} end={vec(0, ground)} colors={['#ffe9dc', '#fff6e2']} />
      </RoundedRect>
      <Circle cx={x + w * 0.82} cy={y + h * 0.18} r={w * 0.09} color="#ffd98a" />
      <Oval x={x - w * 0.2} y={ground - h * 0.12} width={w * 0.8} height={h * 0.4} color="#d8eec9" />
      <Oval x={x + w * 0.4} y={ground - h * 0.08} width={w * 0.9} height={h * 0.4} color="#c9e6b8" />
      <RoundedRect x={x} y={ground} width={w} height={h - (ground - y)} r={0} color="#f1d9a0" />
      <Path path={hay.build()} color="#d6b064" style="stroke" strokeWidth={1.4} strokeCap="round" />
      <ScenePig look={HERD.left} x={x + w * 0.04} y={ground - back * 0.6} width={back} />
      <ScenePig look={HERD.right} x={x + w * 0.56} y={ground - back * 0.62} width={back} facing={-1} />
      <ScenePig look={HERD.front} x={x + (w - front) / 2} y={ground + h * 0.26 - front * 0.66} width={front} />
      {[
        [0.5, 0.16, 0.9],
        [0.38, 0.26, 0.6],
        [0.62, 0.3, 0.7],
      ].map(([fx, fy, s], i) => (
        <Group key={i} transform={[{ translateX: x + w * fx }, { translateY: y + h * fy }, { scale: (s * w) / 160 }]}>
          <Path path={HEART} color="#f28fa5" />
        </Group>
      ))}
    </>
  );
}

const ILLUSTRATIONS: Record<PackArtKind, (box: SceneBox) => ReactNode> = {
  meetTheHerd: MeetTheHerdArt,
};
