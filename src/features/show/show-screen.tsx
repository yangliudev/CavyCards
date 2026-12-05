import { Canvas } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_ASPECT, useCardFonts } from '@/features/cards/card-face';
import { CardRow, rowsOf } from '@/features/cards/card-row';
import { CardThumbnail } from '@/features/cards/card-thumbnail';
import type { CardDef } from '@/features/cards/types';
import { feel } from '@/features/feel/haptics';
import { Countdown, nextMidnight } from '@/features/time/countdown';
import { useNow } from '@/features/time/use-now';
import { copiesOf } from '@/game/collection';
import { friendshipLevel } from '@/game/herd';
import { GAME_RULES } from '@/game/rules';
import { fitsClass, showClass, showOfDay, type ShowResult } from '@/game/show';
import { useGameStore } from '@/game/store';
import { dayKey } from '@/game/treats';

const COLUMNS = 4;
const GAP = 10;
const PADDING = 16;
const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';
const GREEN = '#5d9a4e';
const HEART = '♥︎';
/** The judging reveals one line every STEP_MS. */
const STEP_MS = 520;

const PLACES = ['1st place', '2nd place', '3rd place', 'Highly commended'];
const ROSETTES = ['🥇', '🥈', '🥉', '🎀'];

const cardById = (id: string) => GAME_RULES.set.cards.find((c) => c.id === id);

/**
 * The Cavy Show tab: today's class, a pick of the player's cards to enter
 * (those in class marked), then the judging. Once entered, the day's result
 * stays until the next show at midnight.
 */
export function ShowScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const collection = useGameStore((s) => s.collection);
  const herd = useGameStore((s) => s.herd);
  const lastShow = useGameStore((s) => s.lastShow);
  const rosettes = useGameStore((s) => s.rosettes);
  const [chosen, setChosen] = useState<string | null>(null);
  // Animate the judging only right after entering, not when coming back to the tab.
  const [justEntered, setJustEntered] = useState<string | null>(null);

  const now = useNow(30_000);
  const today = showOfDay(dayKey(now), GAME_RULES.set, GAME_RULES.show);
  const cls = showClass(today.classId);
  const result = lastShow?.day === dayKey(now) ? lastShow : null;
  const cardW = Math.min(96, (width - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const fonts = useCardFonts(cardW);

  const owned = GAME_RULES.set.cards
    .filter((card) => copiesOf(collection, card.id) > 0)
    .sort((a, b) => Number(cls ? fitsClass(b, cls) : 0) - Number(cls ? fitsClass(a, cls) : 0) || a.number - b.number);
  const levelOf = (cardId: string) => {
    const pig = herd.find((p) => p.cardId === cardId);
    return pig ? friendshipLevel(pig.friendship, GAME_RULES.herd.friendship) : null;
  };
  const totals = Object.values(rosettes).reduce<number[]>((sum, won) => sum.map((n, i) => n + won[i]), [0, 0, 0]);
  const chosenCard = chosen ? cardById(chosen) : undefined;

  const enter = () => {
    if (!chosen) return;
    const entered = useGameStore.getState().enterShow(chosen);
    if (!entered) return;
    feel('tap');
    setJustEntered(entered.day + entered.cardId);
    setChosen(null);
  };

  if (!cls) return <View style={styles.root} />;

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
      <Text style={styles.title}>Cavy Show</Text>
      <View style={styles.classCard}>
        <Text style={styles.classLabel}>Today’s class</Text>
        <Text style={styles.className}>{cls.title}</Text>
        <Text style={styles.classBlurb}>{cls.blurb}</Text>
        <Text style={styles.classRules}>
          The judge scores how well your guinea pig fits the class, its rarity, how close it is to you (friendship, if
          it lives in your herd) and a little luck.
        </Text>
        <Text style={styles.next}>
          Next show in <Countdown to={nextMidnight(now)} />
        </Text>
      </View>

      {totals.some((n) => n > 0) && (
        <Text style={styles.rosettes}>
          Your rosettes: {ROSETTES[0]} {totals[0]} · {ROSETTES[1]} {totals[1]} · {ROSETTES[2]} {totals[2]}
        </Text>
      )}

      {result ? (
        <Results result={result} animate={justEntered === result.day + result.cardId} />
      ) : owned.length === 0 ? (
        <Text style={styles.lead}>Open a pack to get a guinea pig to show.</Text>
      ) : (
        <>
          <Text style={styles.section}>Up against</Text>
          {today.rivals.map((rival) => (
            <Text key={rival.exhibitor} style={styles.rival}>
              {rival.exhibitor} with {cardById(rival.cardId)?.name ?? 'a mystery guest'}
            </Text>
          ))}
          <Text style={styles.section}>Choose your entry</Text>
          <Text style={styles.lead}>One entry a day. Cards in class are first.</Text>
        </>
      )}
    </View>
  );

  return (
    <View style={styles.root}>
      <FlatList
        data={result ? [] : rowsOf(owned, COLUMNS)}
        extraData={chosen}
        keyExtractor={(row) => row[0].id}
        ListHeaderComponent={header}
        ItemSeparatorComponent={RowGap}
        contentContainerStyle={{ paddingBottom: chosenCard ? 96 : 32 }}
        renderItem={({ item }) => (
          <CardRow
            cards={item}
            columns={COLUMNS}
            cardW={cardW}
            gap={GAP}
            renderCard={(card) => <CardThumbnail card={card} width={cardW} fonts={fonts} />}
            renderOverlay={(card) => (
              <EntryOverlay
                card={card}
                cardW={cardW}
                inClass={fitsClass(card, cls)}
                level={levelOf(card.id)}
                chosen={chosen === card.id}
                onPress={() => {
                  feel('tick');
                  setChosen(chosen === card.id ? null : card.id);
                }}
              />
            )}
          />
        )}
      />
      {chosenCard && !result && (
        <View style={styles.enterBar}>
          <Pressable style={styles.enter} onPress={enter} accessibilityRole="button">
            <Text style={styles.enterText}>Enter {chosenCard.name} in the show</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function RowGap() {
  return <View style={{ height: GAP }} />;
}

interface EntryOverlayProps {
  card: CardDef;
  cardW: number;
  inClass: boolean;
  /** Friendship level if it lives in the herd, else null. */
  level: number | null;
  chosen: boolean;
  onPress: () => void;
}

function EntryOverlay({ card, cardW, inClass, level, chosen, onPress }: EntryOverlayProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[StyleSheet.absoluteFill, { borderRadius: cardW * 0.06 }, chosen && styles.chosen]}
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      accessibilityLabel={`${card.name}${inClass ? ', in class' : ''}${level !== null ? `, friendship ${level}` : ''}`}>
      {inClass && (
        <View style={styles.inClass}>
          <Text style={styles.inClassText}>In class</Text>
        </View>
      )}
      {level !== null && level > 0 && <Text style={styles.friendship}>{HEART.repeat(level)}</Text>}
    </Pressable>
  );
}

/** The judging: rivals' scores, then the player's, line by line, then the place and the remark card. */
function Results({ result, animate }: { result: ShowResult; animate: boolean }) {
  const card = cardById(result.cardId);
  const fonts = useCardFonts(110);
  const { score } = result;
  const lines: [string, number][] = [
    [score.inClass ? 'In class' : 'Out of class', score.classPoints],
    ['Rarity', score.rarityPoints],
    ['Friendship', score.friendshipPoints],
    ['On the day', score.luckPoints],
  ];
  const rivalsAt = (i: number) => (i + 1) * STEP_MS;
  const linesAt = (i: number) => (result.rivals.length + 1 + i) * STEP_MS;
  const totalAt = linesAt(lines.length);
  const placeAt = totalAt + STEP_MS * 1.5;
  const remarkAt = placeAt + STEP_MS;
  const delay = (ms: number) => (animate ? ms : 0);
  const enter = (ms: number) => (animate ? FadeInDown.delay(ms).duration(300) : undefined);

  // Haptics in step with the reveal: a tick per line, a thud for the place.
  useEffect(() => {
    if (!animate) return;
    const timers = [
      ...result.rivals.map((_, i) => setTimeout(() => feel('tick'), rivalsAt(i))),
      ...lines.map((_, i) => setTimeout(() => feel('tick'), linesAt(i))),
      setTimeout(() => feel('tap'), totalAt),
      setTimeout(() => {
        feel('thud');
        if (result.place === 1) setTimeout(() => feel('success'), 200);
      }, placeAt),
    ];
    return () => timers.forEach(clearTimeout);
    // Runs once per result; the timings are fixed for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, result]);

  return (
    <View style={styles.results}>
      <Text style={styles.section}>The judging</Text>
      {result.rivals.map((rival, i) => (
        <Animated.View key={rival.exhibitor} entering={enter(rivalsAt(i))} style={styles.scoreRow}>
          <Text style={styles.scoreName} numberOfLines={1}>
            {rival.exhibitor}’s {cardById(rival.cardId)?.name}
          </Text>
          <Text style={styles.scoreValue}>{rival.score}</Text>
        </Animated.View>
      ))}

      <View style={styles.yours}>
        {card && (
          <Canvas style={{ width: 110, height: 110 * CARD_ASPECT }}>
            <CardThumbnail card={card} width={110} fonts={fonts} />
          </Canvas>
        )}
        <View style={styles.breakdown}>
          <Text style={styles.yourName}>Your {card?.name}</Text>
          {lines.map(([label, points], i) => (
            <Animated.View key={label} entering={enter(linesAt(i))} style={styles.scoreRow}>
              <Text style={styles.lineLabel}>{label}</Text>
              <Text style={styles.lineValue}>+{points}</Text>
            </Animated.View>
          ))}
          <Animated.View entering={enter(totalAt)} style={[styles.scoreRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{score.total}</Text>
          </Animated.View>
        </View>
      </View>

      <Animated.View entering={animate ? ZoomIn.delay(delay(placeAt)).springify() : undefined} style={styles.place}>
        <Text style={styles.rosette}>{ROSETTES[Math.min(result.place, ROSETTES.length) - 1]}</Text>
        <View>
          <Text style={styles.placeText}>{PLACES[Math.min(result.place, PLACES.length) - 1]}</Text>
          <Text style={styles.prize}>+{result.treats} treats</Text>
        </View>
      </Animated.View>

      {/* The card's tilt is a transform, so the entering animation goes on a wrapper. */}
      <Animated.View entering={enter(remarkAt)}>
        <View style={styles.remark}>
          <Text style={styles.remarkTitle}>Judge’s remarks</Text>
          <Text style={styles.remarkText}>{result.remark}</Text>
        </View>
      </Animated.View>
      <Text style={styles.lead}>Come back tomorrow for the next class.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  header: { paddingHorizontal: PADDING, paddingBottom: 12, gap: 10 },
  title: { color: BROWN, fontSize: 28, fontWeight: '800' },
  lead: { color: MUTED, fontSize: 14, fontWeight: '500' },
  classCard: {
    backgroundColor: '#fff8ec',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#efcf9e',
    padding: 16,
    gap: 4,
  },
  classLabel: { color: ACCENT, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  className: { color: BROWN, fontSize: 22, fontWeight: '800' },
  classBlurb: { color: BROWN, fontSize: 15, fontWeight: '600' },
  classRules: { color: MUTED, fontSize: 13, marginTop: 4 },
  next: { color: MUTED, fontSize: 13, fontWeight: '700', marginTop: 4, fontVariant: ['tabular-nums'] },
  rosettes: { color: BROWN, fontSize: 14, fontWeight: '700' },
  section: { color: BROWN, fontSize: 17, fontWeight: '800', marginTop: 6 },
  rival: { color: MUTED, fontSize: 14 },
  chosen: { borderWidth: 3, borderColor: ACCENT },
  inClass: {
    position: 'absolute',
    top: -6,
    left: -4,
    backgroundColor: GREEN,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  inClassText: { color: 'white', fontSize: 10, fontWeight: '800' },
  friendship: { position: 'absolute', bottom: 2, right: 6, color: '#e2577a', fontSize: 11, fontWeight: '800' },
  enterBar: { position: 'absolute', left: 0, right: 0, bottom: 16, alignItems: 'center' },
  enter: { backgroundColor: ACCENT, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 999 },
  enterText: { color: 'white', fontSize: 16, fontWeight: '800' },
  results: { gap: 8 },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  scoreName: { flex: 1, color: BROWN, fontSize: 14 },
  scoreValue: { color: BROWN, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  yours: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 6,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: '#efdfcd',
  },
  breakdown: { flex: 1, gap: 4 },
  yourName: { color: BROWN, fontSize: 16, fontWeight: '800', marginBottom: 2 },
  lineLabel: { color: MUTED, fontSize: 14 },
  lineValue: { color: BROWN, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  totalRow: { borderTopWidth: 1, borderTopColor: '#efdfcd', paddingTop: 4, marginTop: 2 },
  totalLabel: { color: BROWN, fontSize: 15, fontWeight: '800' },
  totalValue: { color: ACCENT, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'center',
    marginTop: 6,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#fff4cf',
    borderWidth: 2,
    borderColor: '#f2c94c',
  },
  rosette: { fontSize: 40 },
  placeText: { color: '#8a5a12', fontSize: 20, fontWeight: '900' },
  prize: { color: '#8a5a12', fontSize: 14, fontWeight: '700' },
  remark: {
    marginTop: 6,
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#fffdf7',
    borderWidth: 1,
    borderColor: '#e4d6bf',
    transform: [{ rotate: '-1deg' }],
  },
  remarkTitle: { color: ACCENT, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 },
  remarkText: { color: BROWN, fontSize: 15, lineHeight: 22, fontStyle: 'italic' },
});
