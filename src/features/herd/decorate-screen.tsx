import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseButton } from '@/components/close-button';
import { useCardFonts } from '@/features/cards/card-face';
import { CardRow, rowsOf } from '@/features/cards/card-row';
import { CardThumbnail } from '@/features/cards/card-thumbnail';
import type { ItemCard } from '@/features/cards/types';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { itemIn, itemsOf } from '@/game/card-set';
import { copiesOf } from '@/game/collection';
import { areaBasics, basicOf, freeCopies, PEN_BASICS, penComfort, type Pen } from '@/game/herd';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

import { BASIC_ICON, BASIC_NAME } from './basics';

const COLUMNS = 3;
const GAP = 10;
const PADDING = 16;
const MAX_CARD_WIDTH = 140;

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';

/**
 * Pick an item card for one of the pen's spots, or leave it empty. Each copy
 * of an item fills one spot, so items already placed elsewhere show what's left.
 *
 * Each item shows the comfort it would add in this spot, basics bonus and
 * all, and the items that would add the most come first. So an item that
 * completes the area's basics rises to the top even if it's common.
 */
export function DecorateScreen({ spot }: { spot: number }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const collection = useGameStore((s) => s.collection);
  const pen = useGameStore((s) => s.pen);
  const { set, herd: rules } = GAME_RULES;

  const cardW = Math.min(MAX_CARD_WIDTH, (width - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const fonts = useCardFonts(cardW);
  const current = pen[spot] ? itemIn(set, pen[spot]) : undefined;
  const comfort = penComfort(pen, set, rules);
  const area = Math.floor(spot / rules.areas.spots);
  const has = areaBasics(pen, area, set, rules);
  const missing = PEN_BASICS.filter((basic) => !has.includes(basic));
  // The comfort the pen would gain (or lose) with this item here instead.
  const gainOf = (card: ItemCard) => {
    const withIt: Pen = pen.map((id, i) => (i === spot ? card.id : id));
    return penComfort(withIt, set, rules) - comfort;
  };
  const owned = itemsOf(set)
    .filter((card) => copiesOf(collection, card.id) > 0)
    .map((card) => ({ card, gain: gainOf(card) }))
    .sort((a, b) => b.gain - a.gain || b.card.rarity - a.card.rarity || a.card.number - b.card.number)
    .map(({ card }) => card);

  const place = (card: ItemCard | null) => {
    if (!useGameStore.getState().decorate(spot, card?.id ?? null)) {
      feel('reject');
      return;
    }
    feel('tap');
    router.back();
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <CloseButton />
      <FlatList
        data={rowsOf(owned, COLUMNS)}
        keyExtractor={(row) => row[0].id}
        renderItem={({ item }) => (
          <CardRow
            cards={item}
            columns={COLUMNS}
            cardW={cardW}
            gap={GAP}
            renderCard={(card) => <CardThumbnail card={card} width={cardW} fonts={fonts} />}
            renderOverlay={(card) => {
              const free = freeCopies(pen, collection, card.id, spot);
              const here = current?.id === card.id;
              const gain = here ? 0 : gainOf(card);
              const basic = basicOf(card);
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${card.name}, ${here ? 'here now' : `${gain >= 0 ? 'adds' : 'loses'} ${Math.abs(gain)} comfort`}${basic ? `, counts as ${BASIC_NAME[basic]}` : ''}${free < 1 ? ', all placed' : ''}`}
                  disabled={free < 1 || here}
                  onPress={() => place(card)}
                  style={({ pressed }) => [
                    styles.hit,
                    { borderRadius: cardW * 0.06 },
                    here && styles.here,
                    free < 1 && styles.dimmed,
                    pressed && styles.pressed,
                  ]}>
                  {!here && (
                    <View style={[styles.badge, gain < 0 && styles.badgeLoss]}>
                      <Text style={styles.badgeText}>
                        {gain >= 0 ? '+' : '−'}
                        {Math.abs(gain)} comfort
                      </Text>
                    </View>
                  )}
                  {basic && (
                    <View style={styles.basicTag}>
                      <Text style={styles.basicTagText}>{BASIC_ICON[basic]}</Text>
                    </View>
                  )}
                  <Text style={styles.left}>{here ? 'Here now' : free < 1 ? 'All placed' : `${free} free`}</Text>
                </Pressable>
              );
            }}
          />
        )}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Decorate</Text>
            <Text style={styles.lead}>
              Every area wants the four basics a guinea pig needs: hay, water, food and a hideout. With all four, its
              items&apos; comfort counts {rules.earning.basicsBonus === 2 ? 'double' : `${rules.earning.basicsBonus} times`}.
              Your pen has {comfort} comfort, so your herd earns {Math.round(comfort * rules.earning.perComfort * 100)}% more.
            </Text>
            <View style={styles.basics}>
              {PEN_BASICS.map((basic) => (
                <View key={basic} style={[styles.basic, has.includes(basic) && styles.basicHas]}>
                  <Text style={styles.basicIcon}>{BASIC_ICON[basic]}</Text>
                  <Text style={[styles.basicText, has.includes(basic) && styles.basicTextHas]}>
                    {has.includes(basic) ? '✓' : BASIC_NAME[basic]}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={styles.areaNote}>
              {missing.length === 0
                ? `Area ${area + 1} has every basic: double comfort!`
                : `Area ${area + 1} still needs ${missing.map((b) => BASIC_NAME[b]).join(', ')}.`}
            </Text>
            {current && (
              <Pressable style={styles.clear} onPress={() => place(null)} accessibilityRole="button">
                <Text style={styles.clearText}>Take out the {current.name.toLowerCase()}</Text>
              </Pressable>
            )}
            {owned.length === 0 && (
              <Text style={styles.empty}>No items yet. Items like hay and peaflakes come in packs, just like guinea pigs.</Text>
            )}
          </View>
        }
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  content: { paddingHorizontal: PADDING, paddingTop: 12 },
  header: { gap: 8, marginBottom: 16 },
  title: { color: BROWN, fontSize: 28, fontFamily: Font.bold },
  lead: { color: MUTED, fontSize: 14, fontFamily: Font.regular, lineHeight: 20 },
  empty: { fontFamily: Font.regular, color: '#b0967f', fontSize: 14, marginTop: 8 },
  clear: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: ACCENT,
    backgroundColor: 'white',
  },
  clearText: { color: ACCENT, fontSize: 13, fontFamily: Font.bold },
  hit: { ...StyleSheet.absoluteFill, alignItems: 'center' },
  here: { borderWidth: 3, borderColor: ACCENT },
  dimmed: { backgroundColor: 'rgba(253,243,231,0.6)' },
  pressed: { backgroundColor: 'rgba(90,59,46,0.12)' },
  badge: {
    position: 'absolute',
    top: 6,
    backgroundColor: '#5a3b2e',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeLoss: { backgroundColor: '#a5917f' },
  badgeText: { color: 'white', fontSize: 11, fontFamily: Font.bold },
  basicTag: {
    position: 'absolute',
    top: 30,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  basicTagText: { fontSize: 14 },
  basics: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  basic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#d8b994',
  },
  basicHas: { borderStyle: 'solid', borderColor: '#7cbf6a', backgroundColor: '#f1faec' },
  basicIcon: { fontSize: 15 },
  basicText: { color: MUTED, fontSize: 13, fontFamily: Font.semibold },
  basicTextHas: { color: '#4f9a3f' },
  areaNote: { color: BROWN, fontSize: 13, fontFamily: Font.semibold },
  left: {
    position: 'absolute',
    bottom: 6,
    color: BROWN,
    fontSize: 11,
    fontFamily: Font.bold,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
});
