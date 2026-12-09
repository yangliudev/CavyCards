import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import type { ItemCard, PigCard } from '@/features/cards/types';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { CoinsPill } from '@/features/coins/coins-pill';
import { GoalsPill } from '@/features/goals/goals-pill';
import { useGuide } from '@/features/guide/guide-store';
import { TipCard } from '@/features/guide/tip-card';
import { herdTip } from '@/features/guide/tips';
import { itemIn, itemsOf, pigIn, pigsOf } from '@/game/card-set';
import { copiesOf } from '@/game/collection';
import {
  areaBasics,
  areaCount,
  areaOf,
  isHappy,
  isVeggie,
  nextHerdChangeAt,
  openAreas,
  openSpots,
  PEN_BASICS,
  pigsFound,
  readyToEvolve,
  type Need,
  type Veggie,
} from '@/game/herd';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

import { EarningsBar } from './earnings-bar';
import { useHerdView } from './herd-view';
import { pigWidth, spotBox } from './pen';
import { NEED_ICON, PenPig, type PigMotion, type PigReaction } from './pen-pig';
import { BASIC_ICON } from './basics';
import { PenScene, type SceneItem, type ScenePig } from './pen-scene';
import { PigPanel } from './pig-panel';
import { useItemSprites, usePigSprites } from './sprites';
import { useHerdNow } from './use-herd-now';
import { VeggieTray } from './veggie-tray';

/** A fallback check for anything the next-change timer might miss, and for growth. */
const SETTLE_MS = 10_000;
const REACTION_MS = 1400;
/** Sliding to an area after a swipe or a tap on its dot. */
const SLIDE = { duration: 300, easing: Easing.out(Easing.cubic) };

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';
const HEART = '♥︎';

/**
 * The herd's pen, an idle game. The guinea pigs the player chose earn coins
 * on their own, which pile up to be collected; items in the pen's spots make
 * it comfier, so they earn more, and an area with every basic (hay, water,
 * food, a hideout) doubly so. Guinea pigs still ask for a veggie or pets now
 * and then, and catching one popcorning is a bonus: both make them happy for
 * a while, so they earn and grow faster. Tap a guinea pig to see how it's doing
 * and to evolve it once it's grown.
 *
 * The pen is a row of areas, each as wide as the screen: swipe the floor to
 * move to the next one. More open as the player finds more guinea pigs. The pen
 * can go fullscreen, hiding everything but the earnings and the veggies. The
 * status bar stays: hiding it too leaves Android's tab bar sitting too high,
 * with a gap under it, once fullscreen ends.
 *
 * Mounted only while its tab is picked (see the route), so its timers and
 * animations stop when the player is elsewhere.
 */
export function HerdScreen() {
  const insets = useSafeAreaInsets();
  const popcorn = useGameStore((s) => s.popcorn);
  const spots = useGameStore((s) => s.pen);
  const coins = useGameStore((s) => s.coins);
  const collection = useGameStore((s) => s.collection);
  const fullscreen = useHerdView((s) => s.fullscreen);
  const setFullscreen = useHerdView((s) => s.setFullscreen);
  const seen = useGuide((s) => s.seen);
  const [now, setNow] = useState(Date.now);
  const { herd } = useHerdNow(now);
  const [pen, setPen] = useState<{ w: number; h: number } | null>(null);
  const [reactions, setReactions] = useState<Record<string, PigReaction>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [decorating, setDecorating] = useState(false);
  const [page, setPage] = useState(0);
  const [motions, setMotions] = useState<Record<string, PigMotion>>({});
  const penRef = useRef<ComponentRef<typeof View>>(null);
  const positions = useRef(new Map<string, PigMotion>());
  const scrollX = useSharedValue(0);
  const scrollStart = useSharedValue(0);
  const areaWidth = useSharedValue(0);

  const { set, herd: rules, coins: coinRules } = GAME_RULES;
  const areas = areaCount(rules);
  const open = openAreas(collection, set, rules);
  const found = pigsFound(collection, set);
  const spotsOpen = openSpots(collection, set, rules);

  const settle = useCallback(() => {
    useGameStore.getState().settle(true);
    setNow(Date.now());
  }, []);

  useEffect(() => {
    useGameStore.getState().settle(true);
    const id = setInterval(settle, SETTLE_MS);
    return () => clearInterval(id);
  }, [settle]);

  // The guide stops pointing here once the player has met their herd.
  const hasHerd = herd.length > 0;
  useEffect(() => {
    if (hasHerd) useGuide.getState().mark('visitedHerd');
  }, [hasHerd]);

  // Wake up exactly when the next need or popcorn is due.
  const nextChange = nextHerdChangeAt(herd, popcorn);
  useEffect(() => {
    if (nextChange === null) return;
    const id = setTimeout(settle, Math.max(0, nextChange - Date.now()) + 30);
    return () => clearTimeout(id);
  }, [nextChange, settle]);

  // Leaving the herd always brings the tab bar back.
  useEffect(() => () => setFullscreen(false), [setFullscreen]);

  // Android's back button leaves fullscreen before it leaves the app.
  useEffect(() => {
    if (!fullscreen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setFullscreen(false);
      return true;
    });
    return () => sub.remove();
  }, [fullscreen, setFullscreen]);

  const register = useCallback((cardId: string, motion: PigMotion | null) => {
    if (motion) positions.current.set(cardId, motion);
    else positions.current.delete(cardId);
    setMotions((m) => {
      const next = { ...m };
      if (motion) next[cardId] = motion;
      else delete next[cardId];
      return next;
    });
  }, []);

  const goToArea = (area: number) => {
    if (!pen) return;
    setPage(area);
    scrollX.set(withTiming(area * pen.w, SLIDE));
  };

  // Swiping the floor (not a guinea pig: that's petting) moves between areas.
  const pagePan = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-14, 14],
    onActivate: () => {
      'worklet';
      scrollStart.set(scrollX.get());
    },
    onUpdate: (e) => {
      'worklet';
      const max = (areas - 1) * areaWidth.get();
      const raw = scrollStart.get() - e.translationX;
      // A little give past either end.
      const past = raw < 0 ? raw : raw > max ? raw - max : 0;
      scrollX.set(Math.min(max, Math.max(0, raw)) + past * 0.3);
    },
    onDeactivate: (e) => {
      'worklet';
      const w = areaWidth.get();
      if (w <= 0) return;
      // One area at a time, however hard the swipe: a quick flick or a drag
      // past a quarter of the way moves to the next area, otherwise it
      // springs back.
      const from = Math.round(scrollStart.get() / w);
      const dragged = (scrollX.get() - from * w) / w;
      const flick = Math.abs(e.velocityX) > 500 ? -Math.sign(e.velocityX) : 0;
      const step = flick !== 0 ? flick : Math.abs(dragged) > 0.25 ? Math.sign(dragged) : 0;
      const target = Math.max(0, Math.min(areas - 1, from + step));
      scrollX.set(withTiming(target * w, SLIDE));
      scheduleOnRN(setPage, target);
    },
  });

  const worldStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -scrollX.get() }] }));

  const react = (cardId: string, reaction: Omit<PigReaction, 'key'>) => {
    const key = Date.now() + Math.random();
    setReactions((r) => ({ ...r, [cardId]: { ...reaction, key } }));
    setTimeout(() => {
      setReactions((r) => {
        if (r[cardId]?.key !== key) return r;
        const next = { ...r };
        delete next[cardId];
        return next;
      });
    }, REACTION_MS);
  };

  const offer = (cardId: string, given: Need) => {
    const care = useGameStore.getState().careFor(cardId, given);
    setNow(Date.now());
    if (!care) {
      // Content: a stroke still gets a happy hop; a veggie gets politely declined.
      if (given === 'pets') {
        react(cardId, { motion: 'hop', hearts: true });
        feel('tick');
      } else {
        react(cardId, { label: 'Not hungry', motion: 'shake' });
        feel('reject');
      }
      return;
    }
    if (care.kind === 'refused') {
      react(cardId, { label: `Wants ${NEED_ICON[care.wanted]}`, motion: 'shake' });
      feel('reject');
      return;
    }
    // Guinea pigs wheek, a loud whistle, when food is coming, and popcorn
    // (jump for joy) when they're happy.
    const fed = isVeggie(care.need);
    react(cardId, { label: fed ? 'Wheek wheek!' : 'Wheek!', motion: fed ? 'popcorn' : 'hop', hearts: true });
    feel('success');
  };

  const pigW = pen ? pigWidth(pen.w, pen.h) : 0;
  const pigH = pigW * 0.7;

  const onDrop = (veggie: Veggie, x: number, y: number) => {
    const view = penRef.current;
    if (!view || !pen) return;
    view.measureInWindow((penX, penY) => {
      // Guinea pigs are placed across all the areas; the screen shows the scrolled-to part.
      const lx = x - penX + scrollX.get();
      const ly = y - penY;
      let best: string | null = null;
      let bestDistance = Infinity;
      for (const [cardId, position] of positions.current) {
        const cx = position.x.get() + pigW / 2;
        const cy = position.y.get() + pigH / 2;
        const distance = Math.hypot(lx - cx, ly - cy);
        if (Math.abs(lx - cx) < pigW * 0.65 && Math.abs(ly - cy) < pigH * 0.8 && distance < bestDistance) {
          best = cardId;
          bestDistance = distance;
        }
      }
      if (best) offer(best, veggie);
    });
  };

  const onTap = (cardId: string) => {
    if (popcorn.current?.cardId === cardId && useGameStore.getState().catchPopcorn(cardId)) {
      setNow(Date.now());
      react(cardId, { label: 'Caught!', motion: 'popcorn', hearts: true });
      feel('success');
      return;
    }
    feel('tick');
    setSelected(cardId);
  };

  const onPetted = (cardId: string) => offer(cardId, 'pets');

  // What the scene draws: each guinea pig and placed item from its image.
  const herdCards = herd.map((pig) => pigIn(set, pig.cardId)).filter((card): card is PigCard => card !== undefined);
  const placed = [...new Set(spots.slice(0, spotsOpen))]
    .map((id) => (id ? itemIn(set, id) : undefined))
    .filter((card): card is ItemCard => card !== undefined);
  const pigSprites = usePigSprites(herdCards);
  const itemSprites = useItemSprites(placed);
  const scenePigs: ScenePig[] = [];
  for (const pig of herd) {
    const image = pigSprites[pig.cardId];
    const motion = motions[pig.cardId];
    if (image && motion) scenePigs.push({ cardId: pig.cardId, image, motion });
  }
  const sceneItems: SceneItem[] = [];
  if (pen) {
    spots.slice(0, spotsOpen).forEach((id, spot) => {
      const image = id ? itemSprites[id] : undefined;
      if (image) sceneItems.push({ image, ...spotBox(spot, pen.w, pen.h) });
    });
  }

  const poppingId = popcorn.current?.cardId ?? null;
  const indexOf = (id: string | null) => (id ? herd.findIndex((pig) => pig.cardId === id) : -1);
  const nameOf = (id: string | null) => (id ? pigIn(set, id)?.name : undefined);
  const poppingName = nameOf(poppingId);
  const poppingArea = indexOf(poppingId) >= 0 ? areaOf(indexOf(poppingId), rules) : page;
  const readyId = herd.find((pig) => readyToEvolve(pig, set, rules))?.cardId ?? null;
  const readyName = nameOf(readyId);
  const someoneWants = herd.some((pig) => pig.need !== null);
  const ownsPigs = pigsOf(set).some((card) => copiesOf(collection, card.id) > 0);
  const tip = herdTip({
    seen,
    herdSize: herd.length,
    ownsItem: itemsOf(set).some((card) => copiesOf(collection, card.id) > 0),
    itemsPlaced: spots.slice(0, spotsOpen).filter((id) => id !== null).length,
    someoneReadyToEvolve: readyId !== null,
  });
  // Areas where someone wants something, to mark their dots.
  const wanting = new Set(
    herd.flatMap((pig, index) => (pig.need !== null || pig.cardId === poppingId ? [areaOf(index, rules)] : [])),
  );

  // The status line can take you to whoever it's about.
  const poppingElsewhere = poppingName !== undefined && poppingArea !== page;
  const statusTarget: { area: number; open?: string } | null = decorating
    ? null
    : poppingName
      ? poppingElsewhere
        ? { area: poppingArea }
        : null
      : readyId
        ? { area: areaOf(indexOf(readyId), rules), open: readyId }
        : null;
  const onStatus = () => {
    if (!statusTarget) return;
    if (statusTarget.area !== page) goToArea(statusTarget.area);
    if (statusTarget.open) onTap(statusTarget.open);
  };

  // Kept short enough for two lines on a small phone.
  const status = decorating
    ? 'Tap a spot to put an item there. Comfier pens earn more.'
    : herd.length === 0
      ? ownsPigs
        ? 'Your pen is empty. Choose who lives here to start earning coins.'
        : 'No guinea pigs yet. Open a pack to find some.'
      : poppingName
        ? poppingElsewhere
          ? `${poppingName} is popcorning in area ${poppingArea + 1}! Tap here to go there.`
          : `${poppingName} is popcorning! Tap them before they stop.`
        : readyName
          ? `${readyName} is ready to evolve! Tap here to see.`
          : someoneWants
            ? 'Drag veggies to hungry pigs, stroke the ones that want pets. Happy pigs earn more!'
            : `Everyone’s content and earning coins. ${HEART}`;

  // While decorating: which basics the area on screen has.
  const basics = decorating ? areaBasics(spots, page, set, rules) : [];

  const toggleFullscreen = () => {
    feel('tick');
    setFullscreen(!fullscreen);
  };

  return (
    <View
      style={[
        styles.root,
        fullscreen && styles.rootFullscreen,
        { paddingTop: insets.top + (fullscreen ? 8 : 12), paddingBottom: fullscreen ? insets.bottom + 8 : 10 },
      ]}>
      {!fullscreen && (
        <>
          <View style={styles.header}>
            <Text style={styles.title}>Your herd</Text>
            <View style={styles.headerRight}>
              <GoalsPill />
              <CoinsPill />
            </View>
          </View>
          <EarningsBar />
          {tip && !decorating && <TipCard tip={tip} />}
        </>
      )}

      <View
        ref={penRef}
        style={styles.penArea}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          areaWidth.set(w);
          // Stay on the same area when the pen changes size.
          scrollX.set(page * w);
          setPen({ w, h });
        }}>
        {pen && (
          <GestureDetector gesture={pagePan}>
            <View style={StyleSheet.absoluteFill}>
              <PenScene
                width={pen.w}
                height={pen.h}
                areas={areas}
                open={open}
                scrollX={scrollX}
                items={sceneItems}
                pigs={scenePigs}
                pigW={pigW}
              />
              <Animated.View style={[styles.world, { width: pen.w * areas, height: pen.h }, worldStyle]}>
                {Array.from({ length: areas - open }, (_, i) => {
                  const area = open + i;
                  return (
                    <View
                      key={area}
                      pointerEvents="none"
                      style={[styles.locked, { left: area * pen.w, width: pen.w, height: pen.h }]}>
                      <View style={styles.lockedCard}>
                        <SymbolView
                          name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
                          size={24}
                          tintColor={MUTED}
                        />
                        <Text style={styles.lockedTitle}>Area {area + 1}</Text>
                        <Text style={styles.lockedText}>
                          Opens when you’ve found {rules.areas.openAt[area]} different guinea pigs. You’ve found {found}.
                        </Text>
                        <Text style={styles.lockedText}>
                          Room for {rules.areas.pigs} more guinea pigs and {rules.areas.spots} items.
                        </Text>
                      </View>
                    </View>
                  );
                })}
                {herd.map((pig, index) => {
                  const card = pigIn(set, pig.cardId);
                  if (!card) return null;
                  return (
                    <PenPig
                      key={pig.cardId}
                      card={card}
                      need={pig.need}
                      happy={isHappy(pig, now)}
                      ready={readyToEvolve(pig, set, rules)}
                      popcorning={pig.cardId === poppingId}
                      reaction={reactions[pig.cardId] ?? null}
                      index={index}
                      areaX={areaOf(index, rules) * pen.w}
                      areaW={pen.w}
                      penH={pen.h}
                      pigW={pigW}
                      register={register}
                      onTap={onTap}
                      onPetted={onPetted}
                    />
                  );
                })}
                {decorating &&
                  spots.slice(0, spotsOpen).map((id, spot) => {
                    const box = spotBox(spot, pen.w, pen.h);
                    return (
                      <Pressable
                        key={spot}
                        style={[
                          styles.spot,
                          { left: box.x, top: box.y, width: box.w, height: box.h },
                          id ? styles.spotFilled : null,
                        ]}
                        onPress={() => router.push({ pathname: '/decorate/[spot]', params: { spot: String(spot) } })}
                        accessibilityRole="button"
                        accessibilityLabel={id ? `Change the item in spot ${spot + 1}` : `Put an item in spot ${spot + 1}`}>
                        <Text style={styles.spotText}>{id ? 'Change' : '+'}</Text>
                      </Pressable>
                    );
                  })}
              </Animated.View>
            </View>
          </GestureDetector>
        )}

        <View style={styles.topRow} pointerEvents="box-none">
          {fullscreen ? (
            <EarningsBar compact />
          ) : decorating && page < open ? (
            <BasicsBadge has={basics} />
          ) : (
            <View />
          )}
          <Pressable
            style={styles.roundButton}
            onPress={toggleFullscreen}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={fullscreen ? 'Leave fullscreen' : 'Show the pen fullscreen'}>
            <SymbolView
              name={
                fullscreen
                  ? { ios: 'arrow.down.right.and.arrow.up.left', android: 'close_fullscreen', web: 'close_fullscreen' }
                  : { ios: 'arrow.up.left.and.arrow.down.right', android: 'open_in_full', web: 'open_in_full' }
              }
              size={18}
              tintColor={BROWN}
            />
          </Pressable>
        </View>

        {fullscreen && statusTarget && (
          <Pressable style={styles.statusPill} onPress={onStatus} accessibilityRole="button">
            <Text style={styles.statusPillText} numberOfLines={2}>
              {status}
            </Text>
          </Pressable>
        )}

        {areas > 1 && (
          <View style={styles.dots} pointerEvents="box-none">
            {Array.from({ length: areas }, (_, area) => (
              <Pressable
                key={area}
                onPress={() => goToArea(area)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Area ${area + 1}${area >= open ? ', not open yet' : ''}${wanting.has(area) ? ', someone wants something' : ''}`}
                style={[styles.dot, area === page && styles.dotOn, area >= open && styles.dotLocked]}>
                {wanting.has(area) && area !== page && <View style={styles.dotBadge} />}
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {herd.length > 0 && <VeggieTray onDrop={onDrop} />}

      {!fullscreen && (
        <>
          {/* Finding one guinea pig among the herd can be fiddly, so the status can take you to it. */}
          <Pressable onPress={onStatus} disabled={!statusTarget} accessibilityRole={statusTarget ? 'button' : 'text'}>
            <Text
              style={[styles.status, statusTarget && styles.statusLink]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.8}>
              {status}
            </Text>
          </Pressable>

          <View style={styles.actions}>
            <Pressable style={styles.button} onPress={() => router.push('/choose-herd')} accessibilityRole="button">
              <Text style={styles.buttonText}>Choose pigs</Text>
            </Pressable>
            <Pressable
              style={[styles.button, decorating && styles.buttonOn]}
              onPress={() => {
                setSelected(null);
                setDecorating((d) => !d);
              }}
              accessibilityRole="button">
              <Text style={[styles.buttonText, decorating && styles.buttonOnText]}>{decorating ? 'Done' : 'Decorate'}</Text>
            </Pressable>
            {coins >= coinRules.packPrice && (
              <Pressable style={styles.button} onPress={() => router.push('/open-pack')} accessibilityRole="button">
                <Text style={styles.buttonText}>Open a pack</Text>
              </Pressable>
            )}
          </View>
        </>
      )}

      {selected && !decorating && <PigPanel cardId={selected} now={now} onClose={() => setSelected(null)} />}
    </View>
  );
}

/** The basics the area on screen has, while decorating: all four double its comfort. */
function BasicsBadge({ has }: { has: readonly string[] }) {
  const complete = has.length === PEN_BASICS.length;
  return (
    <View
      style={[styles.basics, complete && styles.basicsDone]}
      accessibilityLabel={`This area has ${has.length} of the ${PEN_BASICS.length} basics${complete ? ': double comfort' : ''}`}>
      {PEN_BASICS.map((basic) => (
        <Text key={basic} style={[styles.basicIcon, !has.includes(basic) && styles.basicMissing]}>
          {BASIC_ICON[basic]}
        </Text>
      ))}
      <Text style={[styles.basicsText, complete && styles.basicsTextDone]}>{complete ? '×2 comfort!' : `${has.length}/4 basics`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7', paddingHorizontal: 16, gap: 10 },
  rootFullscreen: { paddingHorizontal: 8, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: BROWN, fontSize: 28, fontFamily: Font.bold },
  penArea: { flex: 1, overflow: 'hidden', borderRadius: 24 },
  world: { position: 'absolute', left: 0, top: 0 },
  locked: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'center', padding: 24 },
  lockedCard: {
    alignItems: 'center',
    gap: 6,
    maxWidth: 280,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#d8b994',
    backgroundColor: 'rgba(255,250,243,0.85)',
  },
  lockedTitle: { color: BROWN, fontSize: 18, fontFamily: Font.bold },
  lockedText: { color: MUTED, fontSize: 13, fontFamily: Font.medium, textAlign: 'center' },
  topRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 30_000,
  },
  basics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,250,243,0.94)',
    borderWidth: 1,
    borderColor: '#efdfcd',
  },
  basicsDone: { borderColor: '#7cbf6a', backgroundColor: '#f1faec' },
  basicIcon: { fontSize: 16 },
  basicMissing: { opacity: 0.25 },
  basicsText: { color: MUTED, fontSize: 12, fontFamily: Font.bold, marginLeft: 4 },
  basicsTextDone: { color: '#4f9a3f' },
  roundButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,250,243,0.92)',
    borderWidth: 1,
    borderColor: '#efdfcd',
  },
  statusPill: {
    position: 'absolute',
    top: 56,
    left: 24,
    right: 24,
    alignItems: 'center',
    zIndex: 30_000,
  },
  statusPillText: {
    color: 'white',
    fontSize: 13,
    fontFamily: Font.bold,
    textAlign: 'center',
    backgroundColor: ACCENT,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  dots: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    zIndex: 30_000,
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: 'rgba(90,59,46,0.35)' },
  dotOn: { width: 22, backgroundColor: BROWN },
  dotLocked: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: 'rgba(90,59,46,0.45)' },
  dotBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: ACCENT,
  },
  spot: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: ACCENT,
    backgroundColor: 'rgba(255,255,255,0.35)',
    zIndex: 20_000,
  },
  spotFilled: { backgroundColor: 'transparent', borderColor: 'rgba(192,96,63,0.6)' },
  spotText: {
    color: ACCENT,
    fontSize: 15,
    fontFamily: Font.bold,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  status: { color: BROWN, fontSize: 14, fontFamily: Font.medium, textAlign: 'center', paddingHorizontal: 8, minHeight: 38 },
  statusLink: { color: ACCENT, textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  button: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'white',
    borderWidth: 1.5,
    borderColor: ACCENT,
  },
  buttonText: { color: ACCENT, fontSize: 14, fontFamily: Font.bold },
  buttonOn: { backgroundColor: ACCENT },
  buttonOnText: { color: 'white' },
});
