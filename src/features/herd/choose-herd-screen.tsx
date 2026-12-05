import { Alert, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseButton } from '@/components/close-button';
import { useCardFonts } from '@/features/cards/card-face';
import { CardRow, rowsOf } from '@/features/cards/card-row';
import { CardThumbnail } from '@/features/cards/card-thumbnail';
import type { PigCard } from '@/features/cards/types';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { useNow } from '@/features/time/use-now';
import { pigsOf } from '@/game/card-set';
import { copiesOf } from '@/game/collection';
import { growthNeeded, herdRoom, nextArea, pigsFound } from '@/game/herd';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

import { useHerdNow } from './use-herd-now';

const COLUMNS = 3;
const GAP = 10;
const PADDING = 16;
const MAX_CARD_WIDTH = 140;

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';

/**
 * Choose who lives in the herd: the player's guinea pigs, those in the herd
 * marked, with how far each has grown. Tap one to move it in or out.
 */
export function ChooseHerdScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const collection = useGameStore((s) => s.collection);
  const now = useNow(30_000);
  const { herd } = useHerdNow(now);
  const { set, herd: rules } = GAME_RULES;

  const cardW = Math.min(MAX_CARD_WIDTH, (width - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const fonts = useCardFonts(cardW);
  const inHerd = (id: string) => herd.find((pig) => pig.cardId === id);
  // In set order, which never changes as pigs move in and out, so a card
  // doesn't jump out from under the next tap.
  const owned = pigsOf(set)
    .filter((card) => copiesOf(collection, card.id) > 0)
    .sort((a, b) => a.number - b.number);
  const room = herdRoom(collection, set, rules);
  const full = herd.length >= room;
  const next = nextArea(collection, set, rules);
  const toFind = next ? next.needed - pigsFound(collection, set) : 0;

  const toggle = (card: PigCard) => {
    const pig = inHerd(card.id);
    if (!pig) {
      if (useGameStore.getState().addToHerd(card.id)) feel('tap');
      else feel('reject');
      return;
    }
    const remove = () => {
      useGameStore.getState().removeFromHerd(card.id);
      feel('tick');
    };
    if (pig.grown <= 0) {
      remove();
      return;
    }
    Alert.alert(`Take ${card.name} out of the herd?`, `You keep the card, but ${card.name}'s growth toward evolving starts over.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Take out', style: 'destructive', onPress: remove },
    ]);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <CloseButton />
      <FlatList
        data={rowsOf(owned, COLUMNS)}
        extraData={herd}
        keyExtractor={(row) => row[0].id}
        renderItem={({ item }) => (
          <CardRow
            cards={item}
            columns={COLUMNS}
            cardW={cardW}
            gap={GAP}
            renderCard={(card) => <CardThumbnail card={card} width={cardW} fonts={fonts} />}
            renderOverlay={(card) => {
              const pig = inHerd(card.id);
              const needed = growthNeeded(card.id, set, rules);
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${card.name}, ${pig ? 'in your herd, tap to take out' : full ? 'herd is full' : 'tap to move in'}`}
                  onPress={() => toggle(card)}
                  style={({ pressed }) => [
                    styles.hit,
                    { borderRadius: cardW * 0.06 },
                    pig && styles.chosen,
                    !pig && full && styles.dimmed,
                    pressed && styles.pressed,
                  ]}>
                  {pig && (
                    <>
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>In herd ✓</Text>
                      </View>
                      {needed !== null && (
                        <View style={[styles.growTrack, { width: cardW * 0.7 }]}>
                          <View style={[styles.growFill, { width: `${Math.min(1, pig.grown / needed) * 100}%` }]} />
                        </View>
                      )}
                    </>
                  )}
                </Pressable>
              );
            }}
          />
        )}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Choose your herd</Text>
            <Text style={styles.lead}>
              {herd.length} of {room} in the pen. Rarer guinea pigs earn more, and each one grows while it lives
              here until it can evolve. Taking one out starts its growth over.
            </Text>
            {next && (
              <Text style={styles.lead}>
                Find {toFind} more different guinea {toFind === 1 ? 'pig' : 'pigs'} to open area {next.area + 1}, with
                room for {rules.areas.pigs} more.
              </Text>
            )}
            {owned.length === 0 && <Text style={styles.empty}>No guinea pigs yet. Open a pack to find some.</Text>}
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
  header: { gap: 6, marginBottom: 16 },
  title: { color: BROWN, fontSize: 28, fontFamily: Font.bold },
  lead: { color: MUTED, fontSize: 14, fontFamily: Font.regular, lineHeight: 20 },
  empty: { fontFamily: Font.regular, color: '#b0967f', fontSize: 14, marginTop: 8 },
  hit: { ...StyleSheet.absoluteFill, alignItems: 'center' },
  chosen: { borderWidth: 3, borderColor: ACCENT },
  dimmed: { backgroundColor: 'rgba(253,243,231,0.45)' },
  pressed: { backgroundColor: 'rgba(90,59,46,0.12)' },
  badge: {
    position: 'absolute',
    top: 6,
    backgroundColor: ACCENT,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: { color: 'white', fontSize: 11, fontFamily: Font.bold },
  growTrack: {
    position: 'absolute',
    bottom: 8,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.85)',
    overflow: 'hidden',
  },
  growFill: { height: '100%', borderRadius: 3, backgroundColor: '#b98ce8' },
});
