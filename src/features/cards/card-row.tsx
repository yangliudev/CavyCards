import { Canvas, Group, Image, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { CARD_ASPECT } from './card-face';
import { renderImage } from './render-image';
import type { CardDef } from './types';

interface CardRowProps<C extends CardDef> {
  cards: readonly C[];
  /** Cards per full row, so a short last row still lines up with the rest. */
  columns: number;
  cardW: number;
  gap: number;
  /** Skia drawing for one card, in its own coordinates. */
  renderCard: (card: C) => ReactNode;
  /** React Native content over one card (press target, badges), filling its box. */
  renderOverlay: (card: C) => ReactNode;
  /**
   * Changes whenever what `renderCard` draws changes (the binder's owned
   * cards, say). Defaults to the cards' ids.
   */
  drawKey?: string;
}

/**
 * One row of still cards for a grid. The cards are drawn once into a single
 * image, and the row's canvas shows that image, so a 60-card grid is 20
 * images rather than 60 cards of vector art redrawn on every frame.
 *
 * Drawing the cards straight onto the row's canvas instead mixed up their
 * art: pieces of one guinea pig showed up on another, or went missing, once
 * the pack had been drawn (Skia 2.14 on Android). Cards drawn into images,
 * like the pack spread and the pen's sprites, come out right.
 */
export function CardRow<C extends CardDef>({ cards, columns, cardW, gap, renderCard, renderOverlay, drawKey }: CardRowProps<C>) {
  const cardH = cardW * CARD_ASPECT;
  const rowW = cardW * columns + gap * (columns - 1);
  const left = (i: number) => i * (cardW + gap);
  const key = `${drawKey ?? cards.map((c) => c.id).join(',')}@${cardW}`;

  const [drawn, setDrawn] = useState<{ key: string; image: SkImage } | null>(null);
  useEffect(() => {
    let cancelled = false;
    const row = (
      <Group>
        {cards.map((card, i) => (
          <Group key={card.id} transform={[{ translateX: left(i) }]}>
            {renderCard(card)}
          </Group>
        ))}
      </Group>
    );
    void renderImage(row, rowW, cardH).then((image) => {
      if (!cancelled && image) setDrawn({ key, image });
    });
    return () => {
      cancelled = true;
    };
    // `key` changes whenever what the row draws does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, rowW, cardH]);

  return (
    <View style={[styles.row, { width: rowW, height: cardH }]}>
      {/* Until a changed row is redrawn, the old drawing stays rather than the row going blank. */}
      {drawn && (
        <Canvas style={StyleSheet.absoluteFill}>
          <Image image={drawn.image} x={0} y={0} width={rowW} height={cardH} />
        </Canvas>
      )}
      {cards.map((card, i) => (
        <View key={card.id} style={[styles.cell, { left: left(i), width: cardW, height: cardH }]}>
          {renderOverlay(card)}
        </View>
      ))}
    </View>
  );
}

/** Splits items into rows of `size`. */
export function rowsOf<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
}

const styles = StyleSheet.create({
  row: { alignSelf: 'center' },
  cell: { position: 'absolute', top: 0 },
});
