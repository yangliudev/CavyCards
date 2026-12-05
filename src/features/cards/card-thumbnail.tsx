import { Rect, Shader } from '@shopify/react-native-skia';

import { CardFace, cardGeometry, foilStrength, type CardFonts } from './card-face';
import { getGoldSheenEffect, getHoloEffect } from './foil-shaders';
import type { CardDef } from './types';

/** The angle the foil is frozen at, so a still card still shows it's special. */
const STILL_TILT = [0.35, -0.25];

/**
 * A still card for grids like the binder: the face, plus its holo or gold
 * sheen frozen at a flattering angle. Draws once and never animates, so many
 * can be on screen at a time.
 */
export function CardThumbnail({ card, width, fonts }: { card: CardDef; width: number; fonts: CardFonts }) {
  const g = cardGeometry(width);
  return (
    <>
      <CardFace card={card} width={width} fonts={fonts} />
      {card.finish === 'goldFrame' && (
        <Rect x={0} y={0} width={g.width} height={g.height}>
          <Shader
            source={getGoldSheenEffect()}
            uniforms={{
              uSize: [g.width, g.height],
              uRadius: g.radius,
              uArt: [g.artX, g.artY, g.artW, g.artH],
              uArtRadius: g.artRadius,
              uTilt: STILL_TILT,
            }}
          />
        </Rect>
      )}
      {foilStrength(card) > 0 && (
        <Rect x={0} y={0} width={g.width} height={g.height}>
          <Shader
            source={getHoloEffect()}
            uniforms={{
              uSize: [g.width, g.height],
              uRadius: g.radius,
              uTilt: STILL_TILT,
              uTime: 0,
              uStrength: foilStrength(card),
            }}
          />
        </Rect>
      )}
    </>
  );
}
