import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusBarBackdrop } from '@/components/status-bar-backdrop';
import { useCardFonts, type CardFonts } from '@/features/cards/card-face';
import { CardRow, rowsOf } from '@/features/cards/card-row';
import { CardThumbnail } from '@/features/cards/card-thumbnail';
import type { CardDef } from '@/features/cards/types';
import { Font } from '@/features/fonts/fonts';
import { useGuide } from '@/features/guide/guide-store';
import { TipCard } from '@/features/guide/tip-card';
import { binderTip } from '@/features/guide/tips';
import { pigSpares } from '@/game/breeding';
import { filterCards, filterCount, NO_FILTER, type CardFilter } from '@/game/card-filter';
import { copiesOf, progressInSet, type Collection } from '@/game/collection';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

import { FilterBar, FilterPanel, filterSummary, ShowSwitch } from './binder-filters';
import { EmptySlot } from './empty-slot';

const COLUMNS = 3;
const GAP = 10;
const PADDING = 16;
const PAGE = '#fdf3e7';
/** Keeps cards a sensible size on tablets. */
const MAX_CARD_WIDTH = 160;

/**
 * The set in number order, three cards to a row: owned cards face up (with
 * their foil frozen at an angle), missing ones as empty slots. Tap an owned
 * card to see it large. The list only mounts the rows near the screen.
 *
 * Filters narrow it: found, missing or spare cards, always on show, and a
 * Filters panel for type, rarity, hair, coat and pen basic. They last while
 * the app runs (the tab stays mounted), not between launches.
 */
export function BinderScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const collection = useGameStore((s) => s.collection);
  const pen = useGameStore((s) => s.pen);
  const set = GAME_RULES.set;
  const [filter, setFilter] = useState<CardFilter>(NO_FILTER);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { owned, total } = progressInSet(collection, set);
  const spares = pigSpares(collection, set);
  const seen = useGuide((s) => s.seen);
  const tip = binderTip({ seen, cardsOwned: owned });

  const cardW = Math.min(MAX_CARD_WIDTH, (width - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const fonts = useCardFonts(cardW);
  const inOrder = useMemo(() => [...set.cards].sort((a, b) => a.number - b.number), [set]);
  const shown = filterCards(inOrder, filter, collection, pen);
  const rows = rowsOf(shown, COLUMNS);
  const summary = filterSummary(filter);

  return (
    <View style={styles.root}>
      <FlatList
        data={rows}
        extraData={collection}
        // Keyed by every card in the row, so a row that filtering changes is
        // drawn afresh rather than showing its old cards until it's redrawn.
        keyExtractor={(row) => row.map((card) => card.id).join(',')}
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
              {spares > 0 ? ` · ${spares} spare guinea ${spares === 1 ? 'pig' : 'pigs'} to breed` : ''}
            </Text>
            {owned === 0 && <Text style={styles.empty}>Open packs to start your collection.</Text>}
            {tip && (
              <View style={styles.tip}>
                <TipCard tip={tip} />
              </View>
            )}

            <ShowSwitch filter={filter} onChange={setFilter} />
            <FilterBar
              filter={filter}
              open={filtersOpen}
              onToggle={() => setFiltersOpen((o) => !o)}
              onClear={() => setFilter(NO_FILTER)}
              shown={shown.length}
              total={total}
            />
            {filtersOpen ? (
              <FilterPanel filter={filter} set={set} onChange={setFilter} />
            ) : (
              filterCount(filter) > 0 && (
                <Text style={styles.summary} numberOfLines={2}>
                  {summary}
                </Text>
              )
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.none}>
            <Text style={styles.noneTitle}>No cards match</Text>
            <Text style={styles.noneText}>
              {filter.show === 'spares'
                ? 'None of these have a copy to spare yet. Duplicates from packs show up here.'
                : 'Try fewer filters.'}
            </Text>
            <Pressable onPress={() => setFilter(NO_FILTER)} accessibilityRole="button" style={styles.noneButton}>
              <Text style={styles.noneButtonText}>Clear filters</Text>
            </Pressable>
          </View>
        }
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
        initialNumToRender={5}
        maxToRenderPerBatch={4}
        windowSize={5}
      />
      <StatusBarBackdrop color={PAGE} />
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
  return (
    <CardRow
      cards={cards}
      columns={COLUMNS}
      cardW={cardW}
      gap={GAP}
      drawKey={cards.map((card) => `${card.id}:${copiesOf(collection, card.id) > 0 ? 'owned' : 'missing'}`).join(',')}
      renderCard={(card) =>
        copiesOf(collection, card.id) > 0 ? (
          <CardThumbnail card={card} width={cardW} fonts={fonts} />
        ) : (
          <EmptySlot card={card} width={cardW} fonts={fonts} />
        )
      }
      renderOverlay={(card) => {
        const copies = copiesOf(collection, card.id);
        if (copies === 0) return null;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${card.name}, ${copies === 1 ? '1 copy' : `${copies} copies`}`}
            onPress={() => router.push({ pathname: '/card/[id]', params: { id: card.id } })}
            style={({ pressed }) => [styles.hit, { borderRadius: cardW * 0.06 }, pressed && styles.pressed]}>
            {copies > 1 && (
              <View style={styles.copies}>
                <Text style={styles.copiesText}>×{copies}</Text>
              </View>
            )}
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE },
  content: { paddingHorizontal: PADDING, paddingBottom: 24 },
  header: { gap: 6, marginBottom: 18 },
  title: { color: '#4a3128', fontSize: 28, fontFamily: Font.bold },
  setName: { color: '#8a6f5c', fontSize: 15, fontFamily: Font.medium },
  track: { height: 8, borderRadius: 4, backgroundColor: '#efdfcd', overflow: 'hidden', marginTop: 6 },
  fill: { height: '100%', borderRadius: 4, backgroundColor: '#e8a07e' },
  count: { color: '#8a6f5c', fontSize: 13, fontFamily: Font.regular },
  tip: { marginTop: 8 },
  empty: { fontFamily: Font.regular, color: '#b0967f', fontSize: 13, marginTop: 4 },
  summary: { color: '#c0603f', fontSize: 13, fontFamily: Font.medium },
  none: { alignItems: 'center', gap: 8, paddingVertical: 32, paddingHorizontal: 24 },
  noneTitle: { color: '#4a3128', fontSize: 17, fontFamily: Font.semibold },
  noneText: { color: '#8a6f5c', fontSize: 14, fontFamily: Font.regular, textAlign: 'center' },
  noneButton: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#c0603f',
  },
  noneButtonText: { color: '#c0603f', fontSize: 15, fontFamily: Font.bold },
  hit: { ...StyleSheet.absoluteFill },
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
  copiesText: { color: 'white', fontSize: 12, fontFamily: Font.semibold },
});
