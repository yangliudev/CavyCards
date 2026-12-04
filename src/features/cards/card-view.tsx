import {
  FilterMode,
  Group,
  Image,
  MipmapMode,
  Rect,
  RoundedRect,
  Shader,
  Text,
  vec,
  type SkImage,
} from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { CardBack, CardFace, cardGeometry, type CardFonts } from './card-face';
import { getGoldSheenEffect, getHoloEffect } from './foil-shaders';
import type { CardDef } from './types';

/** Normalized tilt, -1..1 on each axis. */
export interface Tilt {
  x: number;
  y: number;
}

export const CARD_SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear } as const;

interface CardViewProps {
  card: CardDef;
  width: number;
  fonts: CardFonts;
  /** Pre-rendered front. When null the front is drawn from vectors every frame. */
  faceImage: SkImage | null;
  /** Pre-rendered back. When null the back is drawn from vectors every frame. */
  backImage: SkImage | null;
  /** Foil strength, 0 for none. */
  holoStrength: number;
  tilt: SharedValue<Tilt>;
  /** Milliseconds, drives sparkle twinkle. */
  clock: SharedValue<number>;
  /** 1 while the front faces the viewer, 0 while the back does. */
  frontVisible: SharedValue<number>;
  /** Show a NEW tag on the front: the player didn't own this card before. */
  isNew?: boolean;
}

const NEW_TAG = { fill: '#e2577a', text: '#ffffff' } as const;

/** A small pill over the art window's top-left corner. */
function NewTag({ width, fonts }: { width: number; fonts: CardFonts }) {
  const g = cardGeometry(width);
  const label = 'NEW';
  const textW = fonts.badge.measureText(label).width;
  const h = width * 0.085;
  const w = textW + h * 0.9;
  const x = g.artX + width * 0.025;
  const y = g.artY + width * 0.025;
  return (
    <>
      <RoundedRect x={x} y={y} width={w} height={h} r={h / 2} color={NEW_TAG.fill} />
      <Text x={x + (w - textW) / 2} y={y + h * 0.72} text={label} font={fonts.badge} color={NEW_TAG.text} />
    </>
  );
}

/**
 * One card in its own local coordinates (0,0)–(width,height). The caller
 * positions and rotates it. The hidden side is scaled to zero, not faded,
 * so it costs no fill (and the holo shader never runs on a face-down card).
 */
export function CardView({
  card,
  width,
  fonts,
  faceImage,
  backImage,
  holoStrength,
  tilt,
  clock,
  frontVisible,
  isNew = false,
}: CardViewProps) {
  const g = cardGeometry(width);
  const w = g.width;
  const h = g.height;
  const center = vec(w / 2, h / 2);

  const frontTransform = useDerivedValue(() => [{ scale: frontVisible.get() }]);
  // The back is seen through a 180° turn, so mirror it back to read correctly.
  const backTransform = useDerivedValue(() => {
    const v = 1 - frontVisible.get();
    return [{ scaleX: -v }, { scaleY: v }];
  });

  const holoUniforms = useDerivedValue(() => {
    const t = tilt.get();
    return { uSize: [w, h], uRadius: g.radius, uTilt: [t.x, t.y], uTime: clock.get() / 1000, uStrength: holoStrength };
  });
  const sheenUniforms = useDerivedValue(() => {
    const t = tilt.get();
    return {
      uSize: [w, h],
      uRadius: g.radius,
      uArt: [g.artX, g.artY, g.artW, g.artH],
      uArtRadius: g.artRadius,
      uTilt: [t.x, t.y],
    };
  });

  return (
    <>
      <Group origin={center} transform={backTransform}>
        {backImage ? (
          <Image image={backImage} x={0} y={0} width={w} height={h} fit="fill" sampling={CARD_SAMPLING} />
        ) : (
          <CardBack width={width} fonts={fonts} />
        )}
      </Group>
      <Group origin={center} transform={frontTransform}>
        {faceImage ? (
          <Image image={faceImage} x={0} y={0} width={w} height={h} fit="fill" sampling={CARD_SAMPLING} />
        ) : (
          <CardFace card={card} width={width} fonts={fonts} />
        )}
        {card.finish === 'goldFrame' && (
          <Rect x={0} y={0} width={w} height={h}>
            <Shader source={getGoldSheenEffect()} uniforms={sheenUniforms} />
          </Rect>
        )}
        {holoStrength > 0 && (
          <Rect x={0} y={0} width={w} height={h}>
            <Shader source={getHoloEffect()} uniforms={holoUniforms} />
          </Rect>
        )}
        {isNew && <NewTag width={width} fonts={fonts} />}
      </Group>
    </>
  );
}
