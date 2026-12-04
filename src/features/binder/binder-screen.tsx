import { Canvas, Group } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_ASPECT, useCardFonts, type CardFonts } from '@/features/cards/card-face';
import { CardThumbnail } from '@/features/cards/card-thumbnail';
import type { CardDef } from '@/features/cards/types';
import { copiesOf, progressInSet, spareCopies, type Collection } from '@/game/collection';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

import { EmptySlot } from './empty-slot';

const COLUMNS = 3;
const GAP = 10;
const PADDING = 16;
/** Keeps cards a sensible size on tablets. */
const MAX_CARD_WIDTH = 160;

function rowsOf<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
}

/**
 * The set in number order, three cards to a row: owned cards face up (with
 * their foil frozen at an angle), missing ones as empty slots. Tap an owned
 * card to see it large.
 *
 * Each row is one Skia canvas, so a 60-card set is 20 canvases rather than
 * 60, and the list only mounts the rows near the screen.
 */
export function BinderScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const collection = useGameStore((s) => s.collection);
  const set = GAME_RULES.set;
  const { owned, total } = progressInSet(collection, set);
  const spares = spareCopies(collection);

  const cardW = Math.min(MAX_CARD_WIDTH, (width - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const fonts = useCardFonts(cardW);
  const rows = useMemo(() => rowsOf([...set.cards].sort((a, b) => a.number - b.number), COLUMNS), [set]);

  return (
    <View style={styles.root}>
      <FlatList
        data={rows}
        extraData={collection}
        keyExtractor={(row) => row[0].id}
        renderItem={({ item }) => <BinderRow cards={item} collection={collection} cardW={cardW} fonts={fonts} />}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Binder</Text>
            <Text style={styles.setName}>{set.name}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(owned / Math.max(total, 1)) * 100}%` }]} />
            </View>
            <Text style={styles.count}>
              {owned} of {total} collected
              {spares > 0 ? ` · ${spares} spare ${spares === 1 ? 'copy' : 'copies'}` : ''}
            </Text>
            {owned === 0 && <Text style={styles.empty}>Open packs to start your collection.</Text>}
          </View>
        }
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
        initialNumToRender={5}
        maxToRenderPerBatch={4}
        windowSize={5}
      />
    </View>
  );
}

function RowGap() {
  return <View style={{ height: GAP }} />;
}

interface BinderRowProps {
  cards: CardDef[];
  collection: Collection;
  cardW: number;
  fonts: CardFonts;
}

function BinderRow({ cards, collection, cardW, fonts }: BinderRowProps) {
  const cardH = cardW * CARD_ASPECT;
  const rowW = cardW * COLUMNS + GAP * (COLUMNS - 1);
  const left = (i: number) => i * (cardW + GAP);

  return (
    <View style={[styles.row, { width: rowW, height: cardH }]}>
      <Canvas style={StyleSheet.absoluteFill}>
        {cards.map((card, i) => (
          <Group key={card.id} transform={[{ translateX: left(i) }]}>
            {copiesOf(collection, card.id) > 0 ? (
              <CardThumbnail card={card} width={cardW} fonts={fonts} />
            ) : (
              <EmptySlot card={card} width={cardW} fonts={fonts} />
            )}
          </Group>
        ))}
      </Canvas>
      {cards.map((card, i) => {
        const copies = copiesOf(collection, card.id);
        if (copies === 0) return null;
        return (
          <Pressable
            key={card.id}
            accessibilityRole="button"
            accessibilityLabel={`${card.name}, ${copies === 1 ? '1 copy' : `${copies} copies`}`}
            onPress={() => router.push({ pathname: '/card/[id]', params: { id: card.id } })}
            style={({ pressed }) => [
              styles.hit,
              { left: left(i), width: cardW, height: cardH, borderRadius: cardW * 0.06 },
              pressed && styles.pressed,
            ]}>
            {copies > 1 && (
              <View style={styles.copies}>
                <Text style={styles.copiesText}>×{copies}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  content: { paddingHorizontal: PADDING, paddingBottom: 24 },
  header: { gap: 6, marginBottom: 18 },
  title: { color: '#4a3128', fontSize: 28, fontWeight: '800' },
  setName: { color: '#8a6f5c', fontSize: 15, fontWeight: '600' },
  track: { height: 8, borderRadius: 4, backgroundColor: '#efdfcd', overflow: 'hidden', marginTop: 6 },
  fill: { height: '100%', borderRadius: 4, backgroundColor: '#e8a07e' },
  count: { color: '#8a6f5c', fontSize: 13, fontWeight: '500' },
  empty: { color: '#b0967f', fontSize: 13, marginTop: 4 },
  row: { alignSelf: 'center' },
  hit: { position: 'absolute', top: 0 },
  pressed: { backgroundColor: 'rgba(90,59,46,0.12)' },
  copies: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 26,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#5a3b2e',
    alignItems: 'center',
  },
  copiesText: { color: 'white', fontSize: 12, fontWeight: '700' },
});
