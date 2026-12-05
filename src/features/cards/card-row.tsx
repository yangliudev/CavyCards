import { Canvas, Group } from '@shopify/react-native-skia';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { CARD_ASPECT } from './card-face';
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
}

/**
 * One row of still cards for a grid. The whole row is a single Skia canvas,
 * so a 60-card grid is 20 canvases rather than 60.
 */
export function CardRow<C extends CardDef>({ cards, columns, cardW, gap, renderCard, renderOverlay }: CardRowProps<C>) {
  const cardH = cardW * CARD_ASPECT;
  const left = (i: number) => i * (cardW + gap);

  return (
    <View style={[styles.row, { width: cardW * columns + gap * (columns - 1), height: cardH }]}>
      <Canvas style={StyleSheet.absoluteFill}>
        {cards.map((card, i) => (
          <Group key={card.id} transform={[{ translateX: left(i) }]}>
            {renderCard(card)}
          </Group>
        ))}
      </Canvas>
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
