import { DashPathEffect, Group, Path, RoundedRect, Text } from '@shopify/react-native-skia';

import { cardGeometry, formatCardNumber, type CardFonts } from '@/features/cards/card-face';
import { ITEM_SILHOUETTE } from '@/features/cards/item-art';
import { PIG_BODY, PIG_DESIGN_WIDTH, PIG_EAR } from '@/features/cards/pig-art';
import type { CardDef } from '@/features/cards/types';

const SLOT = { fill: '#f4e7d9', line: '#dcc5ae', pig: '#e8d5c1', text: '#b0967f' } as const;

/**
 * A card the player hasn't found yet: a dashed outline, a plain pig (or item)
 * silhouette and the card's number. The silhouette is the same for every
 * guinea pig, and for every item, so it gives nothing away.
 */
export function EmptySlot({ card, width, fonts }: { card: CardDef; width: number; fonts: CardFonts }) {
  const g = cardGeometry(width);
  const inset = width * 0.012;
  const pigW = g.artW * 0.7;
  const label = formatCardNumber(card.number);
  const labelW = fonts.name.measureText(label).width;
  const outline = {
    x: inset,
    y: inset,
    width: g.width - inset * 2,
    height: g.height - inset * 2,
    r: g.radius,
  };

  return (
    <Group>
      <RoundedRect {...outline} color={SLOT.fill} />
      <RoundedRect {...outline} color={SLOT.line} style="stroke" strokeWidth={width * 0.012}>
        <DashPathEffect intervals={[width * 0.04, width * 0.03]} />
      </RoundedRect>
      <Group
        transform={[
          { translateX: (g.width - pigW) / 2 },
          { translateY: g.height * 0.42 - pigW * 0.35 },
          { scale: pigW / PIG_DESIGN_WIDTH },
        ]}>
        {card.kind === 'pig' ? (
          <>
            <Path path={PIG_BODY} color={SLOT.pig} />
            <Path path={PIG_EAR} color={SLOT.pig} />
          </>
        ) : (
          <Path path={ITEM_SILHOUETTE} color={SLOT.pig} />
        )}
      </Group>
      <Text x={(g.width - labelW) / 2} y={g.height * 0.82} text={label} font={fonts.name} color={SLOT.text} />
    </Group>
  );
}
