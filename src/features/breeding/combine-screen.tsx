import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusBarBackdrop } from '@/components/status-bar-backdrop';
import { useCardFonts } from '@/features/cards/card-face';
import { CardRow, rowsOf } from '@/features/cards/card-row';
import { CardThumbnail } from '@/features/cards/card-thumbnail';
import { formatPercent, rarityPips } from '@/features/cards/format';
import type { ItemCard, Rarity } from '@/features/cards/types';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { BASIC_ICON } from '@/features/herd/basics';
import { itemsOf } from '@/game/card-set';
import { copiesOf } from '@/game/collection';
import { combinableRarities, combineOdds, combinesInto, itemSparesOf, itemSparesOfRarity } from '@/game/combine';
import { basicOf } from '@/game/herd';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

const COLUMNS = 3;
const GAP = 10;
const PADDING = 16;
const PAGE = '#fdf3e7';
const MAX_CARD_WIDTH = 160;
/** The spares shake together for a moment before the new item opens. */
const COMBINE_MS = 380;

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const FAINT = '#b0967f';
const PINK = '#e2577a';
const ACCENT = '#c0603f';

const COPIES = GAME_RULES.combine.copies;

/**
 * Combining items: a few spare items of one rarity become one random item a
 * rarity up. The player picks a rarity; the game picks which spares go in,
 * from the items the player has most of. Copies in the pen, and each item's
 * last copy, are never used.
 */
export function ItemCombining({ switcher }: { switcher: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const collection = useGameStore((s) => s.collection);
  const pen = useGameStore((s) => s.pen);
  const combineItems = useGameStore((s) => s.combineItems);

  const spareItems = itemsOf(GAME_RULES.set)
    .filter((card) => itemSparesOf(collection, pen, card.id) > 0)
    .sort((a, b) => a.rarity - b.rarity || a.number - b.number);
  const cardW = Math.min(MAX_CARD_WIDTH, (width - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const fonts = useCardFonts(cardW);

  // The combining moment: the chosen rarity's panel gives a little shake.
  const [combining, setCombining] = useState<Rarity | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const onCombine = (rarity: Rarity) => {
    if (combining !== null) return;
    setCombining(rarity);
    feel('tick');
    timer.current = setTimeout(() => {
      const combined = combineItems(rarity);
      setCombining(null);
      if (!combined) return;
      feel('success');
      router.push({
        pathname: '/combined/[id]',
        params: { id: combined.card.id, new: combined.isNew ? '1' : '0', rarity: String(rarity) },
      });
    }, COMBINE_MS);
  };

  return (
    <View style={styles.root}>
      <FlatList
        data={rowsOf(spareItems, COLUMNS)}
        keyExtractor={(row) => row[0].id}
        renderItem={({ item }) => (
          <CardRow
            cards={item}
            columns={COLUMNS}
            cardW={cardW}
            gap={GAP}
            renderCard={(card) => <CardThumbnail card={card} width={cardW} fonts={fonts} />}
            renderOverlay={(card) => <SpareBadge card={card} spares={itemSparesOf(collection, pen, card.id)} />}
          />
        )}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={
          <View style={styles.header}>
            {switcher}
            <Text style={styles.title}>Combining</Text>
            <Text style={styles.lead}>
              Combine {COPIES} spare items of one rarity into a random item one rarity up. Spares are copies beyond your
              first that aren&apos;t in your pen.
            </Text>

            {combinableRarities(GAME_RULES.set).map((rarity) => (
              <RarityPanel
                key={rarity}
                rarity={rarity}
                shaking={combining === rarity}
                busy={combining !== null}
                onCombine={() => onCombine(rarity)}
              />
            ))}

            <Pressable accessibilityRole="link" onPress={() => router.push('/odds')} hitSlop={8} style={styles.linkWrap}>
              <Text style={styles.link}>How combining works ›</Text>
            </Pressable>

            <Text style={styles.sectionTitle}>{spareItems.length > 0 ? 'Your spare items' : 'No spare items yet'}</Text>
            {spareItems.length === 0 && (
              <Text style={styles.hint}>Duplicate items from packs land here, as long as they aren&apos;t in your pen.</Text>
            )}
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

function SpareBadge({ card, spares }: { card: ItemCard; spares: number }) {
  const label = `${spares} ${spares === 1 ? 'spare' : 'spares'}`;
  return (
    <View accessible accessibilityLabel={`${card.name}, ${label}`} style={styles.cell}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{label}</Text>
      </View>
    </View>
  );
}

interface RarityPanelProps {
  rarity: Rarity;
  /** This rarity is being combined: the panel gives a little shake. */
  shaking: boolean;
  /** Some combine is under way: the buttons wait. */
  busy: boolean;
  onCombine: () => void;
}

/** One rarity: how many spares, what combining them can make, and the button. */
function RarityPanel({ rarity, shaking, busy, onCombine }: RarityPanelProps) {
  const collection = useGameStore((s) => s.collection);
  const pen = useGameStore((s) => s.pen);
  const into = combinesInto(GAME_RULES.set, rarity) as Rarity;
  const spares = itemSparesOfRarity(collection, pen, GAME_RULES.set, rarity).reduce((sum, e) => sum + e.spares, 0);
  const odds = combineOdds(GAME_RULES.set, rarity);
  const found = (card: ItemCard) => copiesOf(collection, card.id) > 0;
  const newChance = odds.filter((o) => !found(o.card)).reduce((sum, o) => sum + o.chance, 0);
  const ready = spares >= COPIES;
  const short = COPIES - spares;

  const shake = useSharedValue(0);
  useEffect(() => {
    if (!shaking) return;
    shake.set(
      withSequence(
        withTiming(1, { duration: COMBINE_MS * 0.6, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: COMBINE_MS * 0.4 }),
      ),
    );
  }, [shaking, shake]);
  const shakeStyle = useAnimatedStyle(() => {
    const t = shake.get();
    return { transform: [{ rotate: `${Math.sin(t * Math.PI * 6) * t * 2}deg` }, { scale: 1 - t * 0.03 }] };
  });

  return (
    <Animated.View style={[styles.panel, shakeStyle]}>
      <View style={styles.row}>
        <Text style={styles.pips}>{rarityPips(rarity)}</Text>
        <Text style={styles.arrow}>→</Text>
        <Text style={styles.pips}>{rarityPips(into)}</Text>
        <Text style={[styles.spares, ready && styles.sparesReady]}>
          {spares} {spares === 1 ? 'spare' : 'spares'}
        </Text>
      </View>

      <Text style={styles.panelTitle}>Makes one of these, each {formatPercent(1 / odds.length)}</Text>
      <View style={styles.chips}>
        {odds.map(({ card }) => {
          const basic = basicOf(card);
          return (
            <View key={card.id} style={styles.chip}>
              <Text style={[styles.chipText, !found(card) && styles.unknown]} numberOfLines={1}>
                {found(card) ? `${basic ? `${BASIC_ICON[basic]} ` : ''}${card.name}` : 'Not found yet'}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={styles.row}>
        <Text style={styles.newLabel}>Chance of a new item</Text>
        <Text style={styles.newValue}>{formatPercent(newChance)}</Text>
      </View>

      {ready ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={`Uses ${COPIES} spare items with ${rarity} pips`}
          onPress={onCombine}
          disabled={busy}
          style={({ pressed }) => [styles.combine, (pressed || busy) && styles.combinePressed]}>
          <Text style={styles.combineText}>Combine {COPIES}</Text>
        </Pressable>
      ) : (
        <Text style={styles.need}>
          {short} more {short === 1 ? 'spare' : 'spares'} of this rarity to combine
        </Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE },
  content: { paddingHorizontal: PADDING, paddingBottom: 24 },
  header: { gap: 12, marginBottom: 14 },
  title: { color: BROWN, fontSize: 28, fontFamily: Font.bold },
  lead: { color: MUTED, fontSize: 15, fontFamily: Font.regular, marginTop: -6 },
  hint: { fontFamily: Font.regular, color: MUTED, fontSize: 14, marginTop: -6 },
  panel: {
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#efdfcd',
    padding: 16,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pips: { color: PINK, fontSize: 13, letterSpacing: 1 },
  arrow: { color: MUTED, fontSize: 15, fontFamily: Font.semibold },
  spares: { flex: 1, textAlign: 'right', color: MUTED, fontSize: 14, fontFamily: Font.semibold },
  sparesReady: { color: BROWN },
  panelTitle: { color: MUTED, fontSize: 13, fontFamily: Font.semibold, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: '#f4e7d9' },
  chipText: { color: BROWN, fontSize: 13, fontFamily: Font.medium },
  unknown: { color: FAINT, fontFamily: Font.regular, fontStyle: 'italic' },
  newLabel: { flex: 1, color: BROWN, fontSize: 15, fontFamily: Font.semibold },
  newValue: { color: PINK, fontSize: 18, fontFamily: Font.bold, fontVariant: ['tabular-nums'] },
  combine: { marginTop: 4, borderRadius: 999, paddingVertical: 12, alignItems: 'center', backgroundColor: ACCENT },
  combinePressed: { opacity: 0.85 },
  combineText: { color: 'white', fontSize: 16, fontFamily: Font.bold },
  need: { color: FAINT, fontSize: 13, fontFamily: Font.medium, textAlign: 'center', marginTop: 4 },
  linkWrap: { alignSelf: 'center' },
  link: { color: ACCENT, fontSize: 13, fontFamily: Font.semibold },
  sectionTitle: { color: BROWN, fontSize: 17, fontFamily: Font.semibold, marginTop: 8 },
  cell: { ...StyleSheet.absoluteFill },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#5a3b2e',
  },
  badgeText: { color: 'white', fontSize: 11, fontFamily: Font.semibold },
});
