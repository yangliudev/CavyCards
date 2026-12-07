import { Canvas } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusBarBackdrop } from '@/components/status-bar-backdrop';
import { CARD_ASPECT, useCardFonts, type CardFonts } from '@/features/cards/card-face';
import { CardRow, rowsOf } from '@/features/cards/card-row';
import { CardThumbnail } from '@/features/cards/card-thumbnail';
import { formatPercent, rarityPips } from '@/features/cards/format';
import type { PigCard } from '@/features/cards/types';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { babyOdds, coveredBySpares, pigSpares } from '@/game/breeding';
import { pigIn, pigsOf } from '@/game/card-set';
import { copiesOf, sparesOf, type Collection } from '@/game/collection';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

import { ItemCombining } from './combine-screen';

const COLUMNS = 3;
const GAP = 10;
const PADDING = 16;
const PAGE = '#fdf3e7';
const MAX_CARD_WIDTH = 160;
const MAX_PARENT_WIDTH = 150;
/** The likeliest babies are listed by name; the rest share one line. */
const LISTED_BABIES = 5;
/** The parents come together, then the baby's screen opens: short, since players breed again and again. */
const MERGE_MS = 300;
const BREED_MS = 560;
const HEART = '♥︎';

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const FAINT = '#b0967f';
const PINK = '#e2577a';
const ACCENT = '#c0603f';

function cardById(id: string): PigCard[] {
  const card = pigIn(GAME_RULES.set, id);
  return card ? [card] : [];
}

type Mode = 'pigs' | 'items';

/**
 * The Breed tab: what to do with duplicates. Guinea pigs breed in pairs;
 * items combine into rarer items. A switch at the top picks which.
 */
export function BreedingScreen() {
  const [mode, setMode] = useState<Mode>('pigs');
  const switcher = <ModeSwitch mode={mode} onChange={setMode} />;
  return mode === 'pigs' ? <PigBreeding switcher={switcher} /> : <ItemCombining switcher={switcher} />;
}

/** Guinea pigs or items. */
function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  const option = (value: Mode, label: string) => (
    <Pressable
      key={value}
      onPress={() => {
        if (value === mode) return;
        feel('tick');
        onChange(value);
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: mode === value }}
      style={[styles.switchOption, mode === value && styles.switchOn]}>
      <Text style={[styles.switchText, mode === value && styles.switchTextOn]}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={styles.switch} accessibilityRole="tablist">
      {option('pigs', 'Breed guinea pigs')}
      {option('items', 'Combine items')}
    </View>
  );
}

/**
 * Pick two parents from the guinea pigs you have spare copies of, see the odds of
 * each baby, and breed. The parents come together with a heart, briefly, and
 * the baby opens in its own screen, where the same pair can breed again.
 */
function PigBreeding({ switcher }: { switcher: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const collection = useGameStore((s) => s.collection);
  const breed = useGameStore((s) => s.breed);
  const [picked, setPicked] = useState<string[]>([]);

  // A pick can lose its spare under us (bred away, or the save reset), so
  // only the picks the spares still cover count.
  const parents = coveredBySpares(collection, picked).flatMap(cardById);
  const parentIds = parents.map((p) => p.id);
  const sparesLeft = (id: string) => sparesOf(collection, id) - parentIds.filter((p) => p === id).length;
  const spareCards = pigsOf(GAME_RULES.set)
    .filter((card) => sparesOf(collection, card.id) > 0)
    .sort((a, b) => a.number - b.number);

  const cardW = Math.min(MAX_CARD_WIDTH, (width - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const parentW = Math.min(MAX_PARENT_WIDTH, (width - PADDING * 2 - 48) / 2);
  const fonts = useCardFonts(cardW);
  const parentFonts = useCardFonts(parentW);

  // The breeding moment: the parents slide together and a heart pops.
  const [breeding, setBreeding] = useState(false);
  const merge = useSharedValue(0);
  const pop = useSharedValue(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const shift = parentW * 0.38 + 18;
  const leftStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: merge.get() * shift }, { rotate: `${merge.get() * 7}deg` }, { scale: 1 - merge.get() * 0.06 }],
  }));
  const rightStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -merge.get() * shift }, { rotate: `${-merge.get() * 7}deg` }, { scale: 1 - merge.get() * 0.06 }],
  }));
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pop.get() * 1.8 }] }));

  const choose = (card: PigCard) => {
    if (sparesLeft(card.id) <= 0) {
      // Every spare of it is a parent already: tapping it again takes one back.
      const last = parentIds.lastIndexOf(card.id);
      setPicked(parentIds.filter((_, i) => i !== last));
    } else {
      setPicked(parentIds.length < 2 ? [...parentIds, card.id] : [parentIds[0], card.id]);
    }
  };

  const onBreed = () => {
    if (parents.length !== 2 || breeding) return;
    const pair = [parents[0].id, parents[1].id] as const;
    setBreeding(true);
    feel('tick');
    merge.set(withTiming(1, { duration: MERGE_MS, easing: Easing.inOut(Easing.quad) }));
    pop.set(
      withDelay(
        MERGE_MS - 60,
        withSequence(withTiming(1, { duration: 150, easing: Easing.out(Easing.back(2)) }), withTiming(0.7, { duration: 120 })),
      ),
    );
    // The breeding itself waits for the animation, so the parents don't
    // vanish from their slots mid-way if these were their last spares.
    timers.current.push(
      setTimeout(() => {
        const baby = breed(pair);
        if (baby) {
          feel('success');
          // Keep the pair chosen for another go, as far as the spares left allow.
          setPicked(coveredBySpares(useGameStore.getState().collection, pair));
          router.push({
            pathname: '/baby/[id]',
            params: { id: baby.card.id, new: baby.isNew ? '1' : '0', a: pair[0], b: pair[1] },
          });
        }
        // Back in place by the time the baby's screen is closed.
        timers.current.push(
          setTimeout(() => {
            merge.set(0);
            pop.set(0);
            setBreeding(false);
          }, 400),
        );
      }, BREED_MS),
    );
  };

  const hint =
    pigSpares(collection, GAME_RULES.set) < 2
      ? 'You need at least two spare guinea pig copies to breed. Duplicates from packs land here.'
      : parents.length === 0
        ? 'Tap two of your spares below to choose the parents.'
        : 'Choose one more parent.';

  return (
    <View style={styles.root}>
      <FlatList
        data={rowsOf(spareCards, COLUMNS)}
        extraData={picked}
        keyExtractor={(row) => row[0].id}
        renderItem={({ item }) => (
          <CardRow
            cards={item}
            columns={COLUMNS}
            cardW={cardW}
            gap={GAP}
            renderCard={(card) => <CardThumbnail card={card} width={cardW} fonts={fonts} />}
            renderOverlay={(card) => (
              <SpareOverlay
                card={card}
                cardW={cardW}
                left={sparesLeft(card.id)}
                chosen={parentIds.includes(card.id)}
                onPress={() => choose(card)}
              />
            )}
          />
        )}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={
          <View style={styles.header}>
            {switcher}
            <Text style={styles.title}>Breeding</Text>
            <Text style={styles.lead}>
              Pair two guinea pigs you have spares of. The baby takes after its parents&apos; hair and coat. Each parent
              uses up one spare copy, never your last.
            </Text>

            <View style={styles.parents}>
              <Animated.View style={leftStyle}>
                <ParentSlot
                  card={parents[0]}
                  width={parentW}
                  fonts={parentFonts}
                  onRemove={() => {
                    if (!breeding) setPicked(parentIds.slice(1));
                  }}
                />
              </Animated.View>
              {/* U+FE0E asks for the plain glyph, so Android doesn't swap in a red emoji. Drawn over both parents. */}
              <Animated.View style={[styles.heartWrap, heartStyle]}>
                <Text style={styles.heart}>{HEART}</Text>
              </Animated.View>
              <Animated.View style={rightStyle}>
                <ParentSlot
                  card={parents[1]}
                  width={parentW}
                  fonts={parentFonts}
                  onRemove={() => {
                    if (!breeding) setPicked(parentIds.slice(0, 1));
                  }}
                />
              </Animated.View>
            </View>

            {parents.length === 2 ? (
              <BabyPanel a={parents[0]} b={parents[1]} collection={collection} breeding={breeding} onBreed={onBreed} />
            ) : (
              <Text style={styles.hint}>{hint}</Text>
            )}

            {spareCards.length > 0 && <Text style={styles.sectionTitle}>Your spares</Text>}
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

interface SpareOverlayProps {
  card: PigCard;
  cardW: number;
  /** Spare copies not already chosen as a parent. */
  left: number;
  chosen: boolean;
  onPress: () => void;
}

function SpareOverlay({ card, cardW, left, chosen, onPress }: SpareOverlayProps) {
  const spares = `${left} ${left === 1 ? 'spare' : 'spares'}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      accessibilityLabel={`${card.name}, ${chosen ? 'chosen as a parent, ' : ''}${spares} left`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.hit,
        { borderRadius: cardW * 0.06 },
        chosen && styles.chosen,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.badge, chosen && styles.badgeChosen]}>
        <Text style={styles.badgeText}>{chosen && left === 0 ? 'Chosen' : spares}</Text>
      </View>
    </Pressable>
  );
}

interface ParentSlotProps {
  card: PigCard | undefined;
  width: number;
  fonts: CardFonts;
  onRemove: () => void;
}

function ParentSlot({ card, width, fonts, onRemove }: ParentSlotProps) {
  const height = width * CARD_ASPECT;
  if (!card) {
    return (
      <View style={[styles.slot, { width, height, borderRadius: width * 0.06 }]}>
        <Text style={styles.slotPlus}>+</Text>
        <Text style={styles.slotText}>Parent</Text>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${card.name}, a parent`}
      accessibilityHint="Removes it from the pair"
      onPress={onRemove}
      style={({ pressed }) => [{ width, height }, pressed && styles.slotPressed]}>
      <Canvas style={{ width, height }}>
        <CardThumbnail card={card} width={width} fonts={fonts} />
      </Canvas>
      <View style={styles.remove}>
        <Text style={styles.removeText}>×</Text>
      </View>
    </Pressable>
  );
}

interface BabyPanelProps {
  a: PigCard;
  b: PigCard;
  collection: Collection;
  /** The parents are coming together: the button waits. */
  breeding: boolean;
  onBreed: () => void;
}

/** The odds for this pair, from the same function the breeding draw uses, and the Breed button. */
function BabyPanel({ a, b, collection, breeding, onBreed }: BabyPanelProps) {
  const odds = babyOdds(GAME_RULES.set, GAME_RULES.breeding, a, b)
    .filter((o) => o.chance > 0)
    .sort((x, y) => y.chance - x.chance || x.card.number - y.card.number);
  const found = (card: PigCard) => copiesOf(collection, card.id) > 0;
  const newChance = odds.filter((o) => !found(o.card)).reduce((sum, o) => sum + o.chance, 0);
  const others = odds.slice(LISTED_BABIES).reduce((sum, o) => sum + o.chance, 0);

  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Text style={styles.newLabel}>Chance of a new card</Text>
        <Text style={styles.newValue}>{formatPercent(newChance)}</Text>
      </View>
      {newChance === 0 && <Text style={styles.note}>You&apos;ve found every card. Babies still add copies.</Text>}

      <Text style={styles.panelTitle}>Likeliest babies</Text>
      {odds.slice(0, LISTED_BABIES).map(({ card, chance }) => (
        <View key={card.id} style={styles.row}>
          <Text style={[styles.babyName, !found(card) && styles.unknown]} numberOfLines={1}>
            {found(card) ? card.name : 'Not found yet'}
          </Text>
          <Text style={styles.pips}>{rarityPips(card.rarity)}</Text>
          <Text style={styles.value}>{formatPercent(chance)}</Text>
        </View>
      ))}
      {others > 0 && (
        <View style={styles.row}>
          <Text style={styles.babyName}>Any other card</Text>
          <Text style={styles.value}>{formatPercent(others)}</Text>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityHint={`Uses one spare ${a.name} and one spare ${b.name}`}
        onPress={onBreed}
        disabled={breeding}
        style={({ pressed }) => [styles.breed, (pressed || breeding) && styles.breedPressed]}>
        <Text style={styles.breedText}>Breed</Text>
      </Pressable>
      <Pressable accessibilityRole="link" onPress={() => router.push('/odds')} hitSlop={8} style={styles.linkWrap}>
        <Text style={styles.link}>How breeding works ›</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE },
  content: { paddingHorizontal: PADDING, paddingBottom: 24 },
  header: { gap: 12, marginBottom: 14 },
  title: { color: BROWN, fontSize: 28, fontFamily: Font.bold },
  lead: { color: MUTED, fontSize: 15, fontFamily: Font.regular, marginTop: -6 },
  parents: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 4 },
  heartWrap: { zIndex: 10, elevation: 10 },
  heart: { color: PINK, fontSize: 22 },
  switch: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    backgroundColor: '#f1e2d2',
  },
  switchOption: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 999 },
  switchOn: { backgroundColor: 'white' },
  switchText: { color: MUTED, fontSize: 14, fontFamily: Font.semibold },
  switchTextOn: { color: BROWN, fontFamily: Font.bold },
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#dcc5ae',
    backgroundColor: '#f4e7d9',
  },
  slotPlus: { color: FAINT, fontSize: 32, fontFamily: Font.regular },
  slotText: { color: FAINT, fontSize: 14, fontFamily: Font.medium },
  slotPressed: { opacity: 0.8 },
  remove: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#5a3b2e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: 'white', fontSize: 16, fontFamily: Font.semibold, marginTop: -2 },
  hint: { fontFamily: Font.regular, color: MUTED, fontSize: 14, textAlign: 'center' },
  panel: {
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#efdfcd',
    padding: 16,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  newLabel: { flex: 1, color: BROWN, fontSize: 16, fontFamily: Font.semibold },
  newValue: { color: PINK, fontSize: 20, fontFamily: Font.bold, fontVariant: ['tabular-nums'] },
  note: { fontFamily: Font.regular, color: MUTED, fontSize: 13 },
  panelTitle: { color: MUTED, fontSize: 13, fontFamily: Font.semibold, marginTop: 6 },
  babyName: { flex: 1, color: BROWN, fontSize: 15, fontFamily: Font.medium },
  unknown: { color: FAINT, fontFamily: Font.regular, fontStyle: 'italic' },
  pips: { color: PINK, fontSize: 11, letterSpacing: 1 },
  value: { width: 56, color: BROWN, fontSize: 15, fontFamily: Font.semibold, textAlign: 'right', fontVariant: ['tabular-nums'] },
  breed: { marginTop: 10, borderRadius: 999, paddingVertical: 14, alignItems: 'center', backgroundColor: ACCENT },
  breedPressed: { opacity: 0.85 },
  breedText: { color: 'white', fontSize: 17, fontFamily: Font.bold },
  linkWrap: { alignSelf: 'center' },
  link: { color: ACCENT, fontSize: 13, fontFamily: Font.semibold },
  sectionTitle: { color: BROWN, fontSize: 17, fontFamily: Font.semibold, marginTop: 8 },
  hit: { ...StyleSheet.absoluteFill },
  chosen: { borderWidth: 3, borderColor: PINK },
  pressed: { backgroundColor: 'rgba(90,59,46,0.12)' },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#5a3b2e',
  },
  badgeChosen: { backgroundColor: PINK },
  badgeText: { color: 'white', fontSize: 11, fontFamily: Font.semibold },
});
