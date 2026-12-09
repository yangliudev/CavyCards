import { Canvas, Circle, Fill, Group, LinearGradient, RadialGradient, Rect, useClock, vec } from '@shopify/react-native-skia';
import { router, usePreventRemove } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { foilStrength, useCardFonts } from '@/features/cards/card-face';
import type { Tilt } from '@/features/cards/card-view';
import { CardInfo } from '@/features/cards/card-info';
import type { CardDef } from '@/features/cards/types';
import { useCardArt } from '@/features/cards/use-card-art';
import { useDeviceTilt } from '@/features/cards/use-device-tilt';
import { CoinAmount } from '@/features/coins/coin';
import { CoinsPill } from '@/features/coins/coins-pill';
import { TestChip, TestRow, TestTools } from '@/features/dev/test-tools';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { Countdown } from '@/features/time/countdown';
import { copiesOf } from '@/game/collection';
import type { OpenedPack } from '@/game/game-state';
import { GAME_RULES, PACK_SIZE } from '@/game/rules';
import { useGameStore } from '@/game/store';
import { usePackSupply } from '@/game/use-pack-supply';

import { BURST_MS, BurstParticles, MAX_PARTICLES, NORMAL_PARTICLES } from './burst-particles';
import { CoinSpend, type Point } from './coin-spend';
import { FrameStats } from './frame-stats';
import { computeLayout } from './layout';
import { clamp, clamp01 } from './motion';
import { PackCard, type Offset } from './pack-card';
import { SealedPack, TEAR_LINE } from './sealed-pack';

const Phase = { Sealed: 0, Opening: 1, Revealing: 2, Done: 3 } as const;
type PhaseValue = (typeof Phase)[keyof typeof Phase];

/** What a finger on the screen is doing, decided when it touches down. */
const Touch = { None: 0, Tear: 1, Swipe: 2, Tilt: 3, Look: 4 } as const;

const OPEN_MS = 1100;
/** How long a pack holding something special shakes and glows before it opens. */
const CHARGE_MS = 950;
const RUMBLE_TICKS = 7;
const LUCKY_GLOW = '#ffd36a';
const FLIP_MS = 520;
const MOVE_MS = 420;
const SPREAD_MS = 650;
const LOOK_MS = 260;
/** Where the coin sits in the coins pill, from its left edge. */
const PILL_COIN_X = 17;
/** How long the coins and the price take to fly in and fade, with room to spare. */
const SPEND_MS = 2000;
/** All cards are in the tray at this step; one more step spreads them out. */
const SPREAD_STEP = PACK_SIZE * 2;
const LAST_STEP = SPREAD_STEP + 1;
/** A swipe this fast (points a second) sends the card away however short it was. */
const FLING_SPEED = 650;
/** The largest a card gets when brought up to look at, as a scale of the stage card. */

const GLOW: Record<CardDef['finish'], string | null> = {
  plain: null,
  goldFrame: '#ffcf5a',
  holo: '#e9a8ff',
  fullArt: '#8fd8ff',
};

/** NEW goes on the first copy of each card the player didn't own before this pack. */
const isNewAt = (pack: OpenedPack, index: number) => {
  const id = pack.cards[index].id;
  return pack.newCardIds.includes(id) && pack.cards.findIndex((c) => c.id === id) === index;
};

const NO_CARDS: CardDef[] = [];
const NO_FLING: Offset[] = Array.from({ length: PACK_SIZE }, () => ({ x: 0, y: 0 }));

/** The glow for a pack worth a build-up (lucky, or holding a holo or full art), or null. */
function specialGlow(pack: OpenedPack): string | null {
  if (pack.lucky) return LUCKY_GLOW;
  if (pack.cards.some((c) => c.finish === 'fullArt')) return GLOW.fullArt;
  if (pack.cards.some((c) => c.finish === 'holo')) return GLOW.holo;
  return null;
}

/** A soft rumble while the pack charges, then a thud as it bursts. */
function rumble() {
  let ticks = 0;
  const id = setInterval(() => {
    feel('tick');
    ticks += 1;
    if (ticks >= RUMBLE_TICKS) clearInterval(id);
  }, CHARGE_MS / RUMBLE_TICKS);
  setTimeout(() => feel('thud'), 160 + CHARGE_MS);
}

/**
 * Opening a pack, on its own screen over the tabs: tear it open, reveal its
 * cards one by one, then see them all in a spread. From the moment the pack
 * is torn until the spread, the screen can't be left (no tabs, and the back
 * button waits), so a pack is always seen through.
 *
 * Tearing uses a free pack from the timer if one is ready, otherwise the
 * price in coins; the label at the top says which, and the coins pill shows
 * any coins going out. A pack holding a holo or full art (or a lucky pack)
 * shakes and glows before it opens.
 *
 * Revealing: each card waits face down (special finishes glowing) for a tap
 * to turn it over, never turning on its own, so a tap meant to flip it can't
 * land after it has flipped and send it away. Tap it again, or swipe it away
 * (it follows the finger), for the next one. Tap any card already revealed, in the tray or in
 * the spread, to bring it up large and look at it; tap again to put it back.
 *
 * Everything is drawn in one Skia canvas. Animation state lives in shared
 * values and the gesture runs on the UI thread, so the JS thread is idle
 * during the sequence; React only re-renders when a pack is opened, a card
 * is looked at, the coins change or a test toggle changes. It started as the
 * renderer test, so the frame-rate readout and the stress toggles are still
 * here, under Test tools.
 */
export function PackOpeningScreen() {
  // Measure the root view rather than trust the window size: on Android the
  // window size can leave out the navigation bar.
  const windowSize = useWindowDimensions();
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const { width, height } = measured ?? windowSize;
  const insets = useSafeAreaInsets();
  const layout = useMemo(() => computeLayout(width, height, insets.top, insets.bottom), [width, height, insets.top, insets.bottom]);
  const fonts = useCardFonts(layout.cardW);

  // The pack on stage once it's torn open; null while it's still sealed.
  const [pack, setPack] = useState<OpenedPack | null>(null);
  // Coins flying from the pill into a pack just paid for, from where the pill is.
  const [spend, setSpend] = useState<{ key: number; from: Point } | null>(null);
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const pillRef = useRef<ComponentRef<typeof View>>(null);
  const cards = pack?.cards ?? NO_CARDS;
  const supply = usePackSupply();
  const coins = useGameStore((s) => s.coins);
  const collection = useGameStore((s) => s.collection);
  const price = GAME_RULES.coins.packPrice;
  const nextIsFree = supply.ready > 0;
  const canOpenNow = nextIsFree || coins >= price;
  const [uiPhase, setUiPhase] = useState<PhaseValue>(Phase.Sealed);
  const [looking, setLooking] = useState(-1);
  const [allHolo, setAllHolo] = useState(false);
  const [cachedArt, setCachedArt] = useState(true);
  const [moreConfetti, setMoreConfetti] = useState(false);
  const [autoSwayOn, setAutoSwayOn] = useState(false);

  // From the tear to the spread, the pack has to be seen through.
  usePreventRemove(uiPhase === Phase.Opening || uiPhase === Phase.Revealing);

  const autoSway = useSharedValue(false);
  const particleCount = useSharedValue(NORMAL_PARTICLES);
  const { tilt: deviceTilt, source: tiltSource } = useDeviceTilt(autoSway);
  const clock = useClock();
  const cardArt = useCardArt(cards, layout.cardW, fonts, cachedArt);

  const phase = useSharedValue<PhaseValue>(Phase.Sealed);
  const tear = useSharedValue(0);
  const opened = useSharedValue(0);
  const burst = useSharedValue(0);
  const step = useSharedValue(0);
  const stepTarget = useSharedValue(0);
  const canOpen = useSharedValue(false);
  const dragTilt = useSharedValue<Tilt>({ x: 0, y: 0 });
  const touch = useSharedValue<number>(Touch.None);
  const touchStart = useSharedValue({ x: 0, y: 0, t: 0 });
  const lastPan = useSharedValue({ vx: 0, vy: 0 });
  const swipe = useSharedValue<Offset>({ x: 0, y: 0 });
  const fling = useSharedValue<Offset[]>(NO_FLING);
  const look = useSharedValue(-1);
  const lookT = useSharedValue(0);
  const charge = useSharedValue(0);
  const chargeOn = useSharedValue(false);
  const chargeColor = useSharedValue(LUCKY_GLOW);
  const finishes = useSharedValue<CardDef['finish'][]>([]);

  useEffect(() => {
    canOpen.set(canOpenNow);
  }, [canOpen, canOpenNow]);

  // A sealed pack the player can't open is dimmed.
  const sealedOpacity = useDerivedValue(() => (phase.get() !== Phase.Sealed || canOpen.get() ? 1 : 0.45));
  // Everything but the card being looked at dims behind it.
  const dimOpacity = useDerivedValue(() => lookT.get() * 0.5);

  useAnimatedReaction(
    () => phase.get(),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(setUiPhase, current);
    },
  );

  // A haptic as each card flips, stronger for rarer finishes. Odd steps are flips.
  useAnimatedReaction(
    () => stepTarget.get(),
    (target, previous) => {
      if (target === previous || target % 2 === 0 || target > SPREAD_STEP) return;
      const finish = finishes.get()[(target - 1) / 2];
      scheduleOnRN(feel, finish === 'holo' || finish === 'fullArt' ? 'thud' : finish === 'goldFrame' ? 'success' : 'tick');
    },
  );

  const goTo = (target: number, duration: number) => {
    'worklet';
    stepTarget.set(target);
    step.set(withTiming(target, { duration, easing: Easing.linear }));
  };

  const resetStage = () => {
    setPack(null);
    setSpend(null);
    setLooking(-1);
    finishes.set([]);
    charge.set(0);
    chargeOn.set(false);
    particleCount.set(moreConfetti ? MAX_PARTICLES : NORMAL_PARTICLES);
    tear.set(0);
    opened.set(0);
    burst.set(0);
    step.set(0);
    stepTarget.set(0);
    swipe.set({ x: 0, y: 0 });
    fling.set(NO_FLING);
    look.set(-1);
    lookT.set(0);
    dragTilt.set({ x: 0, y: 0 });
    phase.set(Phase.Sealed);
  };

  // Starts the coins flying from the pill's coin, wherever the pill sits.
  const showSpend = () => {
    pillRef.current?.measureInWindow((px, py, _pw, ph) => {
      rootRef.current?.measureInWindow((rx, ry) => {
        setSpend({ key: Date.now(), from: { x: px - rx + PILL_COIN_X, y: py - ry + ph / 2 } });
      });
    });
  };
  useEffect(() => {
    if (!spend) return;
    const id = setTimeout(() => setSpend((s) => (s?.key === spend.key ? null : s)), SPEND_MS);
    return () => clearTimeout(id);
  }, [spend]);

  // Runs on the JS thread once the tear is committed. The cards stay face down
  // until they finish rising (over a second later), so their art has time to render.
  const spendPack = () => {
    const result = useGameStore.getState().openPack();
    if (!result) {
      resetStage();
      return;
    }
    setPack(result);
    if (result.paidWith === 'coins') showSpend();
    finishes.set(result.cards.map((c) => c.finish));
    feel('tap');
    const glow = specialGlow(result);
    if (glow) {
      chargeColor.set(glow);
      chargeOn.set(true);
      particleCount.set(MAX_PARTICLES);
      rumble();
    }
  };

  const burstOpen = () => {
    'worklet';
    burst.set(0);
    burst.set(withTiming(1, { duration: BURST_MS, easing: Easing.linear }));
    opened.set(
      withTiming(1, { duration: OPEN_MS, easing: Easing.linear }, (done) => {
        if (done) phase.set(Phase.Revealing);
      }),
    );
  };

  const startOpening = () => {
    'worklet';
    if (phase.get() !== Phase.Sealed || !canOpen.get()) return;
    phase.set(Phase.Opening);
    // The draw happens on the JS thread now, well before the tear finishes,
    // so by then chargeOn says whether this pack builds up first.
    scheduleOnRN(spendPack);
    tear.set(
      withTiming(1, { duration: 160 }, (finished) => {
        if (!finished) return;
        if (!chargeOn.get()) {
          burstOpen();
          return;
        }
        charge.set(
          withTiming(1, { duration: CHARGE_MS, easing: Easing.in(Easing.quad) }, (charged) => {
            if (charged) burstOpen();
          }),
        );
      }),
    );
  };

  const advance = () => {
    'worklet';
    const s = stepTarget.get();
    if (s >= SPREAD_STEP) return;
    if (s % 2 === 0) {
      goTo(s + 1, FLIP_MS); // top card is face down: flip it
      return;
    }
    // Top card is face up: send it to the tray, from wherever the finger left it.
    const card = (s - 1) / 2;
    const left = swipe.get();
    if (left.x !== 0 || left.y !== 0) {
      const flung = fling.get().slice();
      flung[card] = left;
      fling.set(flung);
      swipe.set({ x: 0, y: 0 });
    }
    const next = (s + 1) / 2;
    if (next >= PACK_SIZE) {
      stepTarget.set(LAST_STEP);
      step.set(
        withSequence(
          withTiming(SPREAD_STEP, { duration: MOVE_MS, easing: Easing.linear }),
          withTiming(LAST_STEP, { duration: SPREAD_MS, easing: Easing.linear }, (finished) => {
            if (finished) phase.set(Phase.Done);
          }),
        ),
      );
    } else {
      goTo(s + 1, MOVE_MS);
    }
  };

  /** The revealed card under a point (in the tray while revealing, in the spread after), or -1. */
  const cardAt = (x: number, y: number) => {
    'worklet';
    const L = layout;
    const inside = (cx: number, cy: number, scale: number) =>
      Math.abs(x - cx) <= (L.cardW * scale) / 2 && Math.abs(y - cy) <= (L.cardH * scale) / 2;
    const ph = phase.get();
    if (ph === Phase.Done) {
      for (let i = 0; i < PACK_SIZE; i++) if (inside(L.spreadXs[i], L.spreadYs[i], L.spreadScale)) return i;
    } else if (ph === Phase.Revealing) {
      // Cards before the one on top have gone to the tray.
      const inTray = Math.floor(stepTarget.get() / 2);
      for (let i = 0; i < inTray; i++) if (inside(L.trayXs[i], L.trayY, L.trayScale)) return i;
    }
    return -1;
  };

  const lookAt = (index: number) => {
    'worklet';
    look.set(index);
    lookT.set(withTiming(1, { duration: LOOK_MS, easing: Easing.out(Easing.cubic) }));
    scheduleOnRN(setLooking, index);
    scheduleOnRN(feel, 'tick');
  };

  const stopLooking = () => {
    'worklet';
    lookT.set(
      withTiming(0, { duration: LOOK_MS - 40, easing: Easing.inOut(Easing.cubic) }, (done) => {
        if (!done) return;
        look.set(-1);
        scheduleOnRN(setLooking, -1);
      }),
    );
  };

  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      'worklet';
      touchStart.set({ x: e.x, y: e.y, t: Date.now() });
      lastPan.set({ vx: 0, vy: 0 });
      const ph = phase.get();
      touch.set(
        look.get() >= 0
          ? Touch.Look
          : ph === Phase.Sealed
            ? Touch.Tear
            : ph === Phase.Revealing && stepTarget.get() < SPREAD_STEP
              ? Touch.Swipe
              : ph === Phase.Done
                ? Touch.Tilt
                : Touch.None,
      );
    },
    onUpdate: (e) => {
      'worklet';
      lastPan.set({ vx: e.velocityX, vy: e.velocityY });
      const mode = touch.get();
      if (mode === Touch.Tear) {
        if (canOpen.get()) tear.set(clamp01(e.translationX / (layout.packW * 0.85)));
      } else if (mode === Touch.Swipe) {
        // A face-up card follows the finger; a face-down one only gives a little.
        const faceUp = stepTarget.get() % 2 === 1;
        const give = faceUp ? 1 : 0.12;
        swipe.set({ x: e.translationX * give, y: e.translationY * give });
        dragTilt.set({ x: clamp(e.translationX / 220, -1, 1), y: clamp(e.translationY / 220, -1, 1) });
      } else if (mode === Touch.Tilt || mode === Touch.Look) {
        dragTilt.set({ x: clamp(e.translationX / 140, -1, 1), y: clamp(e.translationY / 140, -1, 1) });
      }
    },
    onFinalize: (e) => {
      'worklet';
      const start = touchStart.get();
      const moved = Math.hypot(e.x - start.x, e.y - start.y);
      const isTap = moved < 12 && Date.now() - start.t < 450;
      const { vx, vy } = lastPan.get();
      const fast = Math.hypot(vx, vy) > FLING_SPEED;
      const mode = touch.get();
      touch.set(Touch.None);
      if (mode === Touch.Tear) {
        if (isTap || tear.get() > 0.45 || (vx > 700 && tear.get() > 0.12)) startOpening();
        else tear.set(withSpring(0));
        return;
      }
      if (mode === Touch.Look) {
        if (isTap) stopLooking();
      } else if (mode === Touch.Tilt) {
        const index = isTap ? cardAt(e.x, e.y) : -1;
        if (index >= 0) lookAt(index);
      } else if (mode === Touch.Swipe) {
        const index = isTap ? cardAt(e.x, e.y) : -1;
        const faceUp = stepTarget.get() % 2 === 1;
        if (index >= 0) {
          lookAt(index);
          swipe.set(withSpring({ x: 0, y: 0 }));
        } else if (isTap || fast || (faceUp ? moved > layout.cardW * 0.3 : moved > 40)) {
          advance();
          if (!faceUp) swipe.set(withSpring({ x: 0, y: 0 }));
        } else {
          swipe.set(withSpring({ x: 0, y: 0 }));
        }
      }
      dragTilt.set(withSpring({ x: 0, y: 0 }));
    },
  });

  const openAnother = () => {
    feel('tap');
    resetStage();
  };

  const toggle = (setter: (v: boolean) => void, value: boolean, onChange?: (v: boolean) => void) => () => {
    setter(!value);
    onChange?.(!value);
  };

  const tearY = layout.stageY - layout.packH / 2 + layout.packH * TEAR_LINE;
  const lookedAt = looking >= 0 ? cards[looking] : undefined;

  const renderCard = (card: CardDef, index: number) => (
    <PackCard
      key={`${card.id}-${index}`}
      index={index}
      card={card}
      layout={layout}
      fonts={fonts}
      faceImage={cardArt.faces[card.id] ?? null}
      backImage={cardArt.back}
      holoStrength={Math.max(foilStrength(card), allHolo ? 0.9 : 0)}
      glowColor={GLOW[card.finish]}
      step={step}
      stepTarget={stepTarget}
      swipe={swipe}
      fling={fling}
      focus={look}
      focusT={lookT}
      opened={opened}
      spreadStep={SPREAD_STEP}
      deviceTilt={deviceTilt}
      dragTilt={dragTilt}
      clock={clock}
      isNew={pack !== null && isNewAt(pack, index)}
    />
  );

  // The label at the top: what this pack costs, or what it cost.
  const paidFree = pack ? pack.paidWith === 'free' : nextIsFree;
  const payment =
    uiPhase === Phase.Sealed && !canOpenNow ? null : paidFree ? (
      <Text style={styles.paymentText}>Free pack</Text>
    ) : (
      <View style={styles.paymentRow}>
        <Text style={styles.paymentText}>{pack ? 'Bought for' : 'Costs'}</Text>
        <CoinAmount amount={price} size={15} style={styles.paymentText} />
      </View>
    );

  return (
    <View
      ref={rootRef}
      style={styles.root}
      onLayout={(e) => setMeasured({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <GestureDetector gesture={pan}>
        {/* Not opaque: on Android an opaque canvas is a SurfaceView, which lags behind screen changes. */}
        <Canvas style={StyleSheet.absoluteFill}>
          <Fill>
            <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={['#fdf3e7', '#f3dcc6']} />
          </Fill>
          <Circle cx={layout.stageX} cy={layout.stageY} r={width * 0.7}>
            <RadialGradient
              c={vec(layout.stageX, layout.stageY)}
              r={width * 0.7}
              colors={['rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']}
            />
          </Circle>

          <Group opacity={sealedOpacity}>
            <SealedPack
              layout={layout}
              design={GAME_RULES.set.pack}
              packSize={PACK_SIZE}
              tilt={deviceTilt}
              clock={clock}
              tear={tear}
              opened={opened}
              cachedArt={cachedArt}
              charge={charge}
              chargeColor={chargeColor}
            />
          </Group>

          {/* Drawn back to front so card 0 sits on top of the stack, and a card being looked at over a dimmed rest. */}
          {cards.map((card, index) => (index === looking ? null : renderCard(card, index))).reverse()}
          {looking >= 0 && <Rect x={0} y={0} width={width} height={height} color="#3b261c" opacity={dimOpacity} />}
          {looking >= 0 && cards[looking] && renderCard(cards[looking], looking)}

          <BurstParticles
            originX={layout.stageX}
            originY={tearY}
            spanX={layout.packW * 0.8}
            progress={burst}
            count={particleCount}
          />
        </Canvas>
      </GestureDetector>

      <View style={[styles.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <View style={styles.topSide}>
          {uiPhase === Phase.Sealed && (
            <Pressable onPress={() => router.back()} hitSlop={12} style={styles.close} accessibilityRole="button">
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          )}
        </View>
        {payment && (
          <View style={[styles.payment, !paidFree && styles.paymentCoins]} accessibilityLiveRegion="polite">
            {payment}
          </View>
        )}
        <View style={[styles.topSide, styles.topRight]}>
          <View ref={pillRef}>
            <CoinsPill />
          </View>
        </View>
      </View>

      {spend && (
        <CoinSpend
          key={spend.key}
          from={spend.from}
          to={{ x: layout.stageX, y: tearY }}
          labelY={layout.stageY - layout.packH / 2 - 26}
          amount={price}
        />
      )}

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 10 }]} pointerEvents="box-none">
        {lookedAt ? (
          <Animated.View entering={FadeIn.duration(200)} style={styles.lookInfo} pointerEvents="none">
            {pack && isNewAt(pack, looking) && <Text style={styles.newTag}>NEW</Text>}
            <CardInfo card={lookedAt} copies={copiesOf(collection, lookedAt.id)} />
            <Text style={styles.hint}>Drag to tilt · tap to put it back</Text>
          </Animated.View>
        ) : uiPhase === Phase.Done ? (
          <>
            {/* A lucky pack says so in the headline: the spread fills the screen above, so there's no room for the banner. */}
            <Text style={styles.headline}>
              {pack?.lucky && <Text style={styles.luckyInline}>✨ Lucky pack! </Text>}
              {newCardsLabel(pack?.newCardIds.length ?? 0)}
            </Text>
            <Text style={styles.hint}>Tap a card to look closer</Text>
            {canOpenNow ? (
              <View style={styles.buttons}>
                <Pressable style={styles.button} onPress={openAnother} accessibilityRole="button">
                  {nextIsFree ? (
                    <Text style={styles.buttonText}>Open another · free</Text>
                  ) : (
                    <View style={styles.paymentRow}>
                      <Text style={styles.buttonText}>Open another ·</Text>
                      <CoinAmount amount={price} size={16} style={styles.buttonText} />
                    </View>
                  )}
                </Pressable>
                <Pressable style={styles.buttonQuiet} onPress={() => router.back()} accessibilityRole="button">
                  <Text style={styles.buttonQuietText}>Done</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={styles.note}>
                  That was your last pack for now.
                  {supply.nextPackAt !== null && (
                    <>
                      {' '}
                      Next free pack in <Countdown to={supply.nextPackAt} />.
                    </>
                  )}
                </Text>
                <Pressable style={styles.button} onPress={() => router.back()} accessibilityRole="button">
                  <Text style={styles.buttonText}>Done</Text>
                </Pressable>
              </>
            )}
          </>
        ) : uiPhase === Phase.Sealed && !canOpenNow ? (
          <View style={styles.empty}>
            <Text style={styles.headline}>No packs to open right now</Text>
            <Text style={styles.note}>
              {supply.nextPackAt !== null ? (
                <>
                  Next free pack in <Countdown to={supply.nextPackAt} />, or{' '}
                </>
              ) : null}
              collect {price - coins} more coins from your herd to buy one.
            </Text>
          </View>
        ) : (
          <>
            {/*
             * In the bottom bar, which the layout keeps clear of cards: up top
             * it sat over the tray of revealed cards and the spread.
             */}
            {pack?.lucky && uiPhase !== Phase.Sealed && (
              <Animated.View entering={ZoomIn.springify()} style={styles.lucky} accessibilityLiveRegion="polite">
                <Text style={styles.luckyText}>✨ Lucky pack! ✨</Text>
              </Animated.View>
            )}
            <Text style={styles.hint}>
              {uiPhase === Phase.Sealed
                ? 'Swipe across the top to tear it open, or tap'
                : uiPhase === Phase.Revealing
                  ? 'Tap to turn it over, then tap or swipe it away'
                  : ' '}
            </Text>
          </>
        )}
        <TestTools>
          <FrameStats tiltSource={tiltSource} />
          <TestRow>
            <TestChip label="Cached art" on={cachedArt} onPress={toggle(setCachedArt, cachedArt)} />
            <TestChip label="All holo" on={allHolo} onPress={toggle(setAllHolo, allHolo)} />
            <TestChip
              label="3× confetti"
              on={moreConfetti}
              onPress={toggle(setMoreConfetti, moreConfetti, (v) => particleCount.set(v ? MAX_PARTICLES : NORMAL_PARTICLES))}
            />
            <TestChip label="Auto-sway" on={autoSwayOn} onPress={toggle(setAutoSwayOn, autoSwayOn, (v) => autoSway.set(v))} />
          </TestRow>
        </TestTools>
      </View>
    </View>
  );
}

function newCardsLabel(count: number): string {
  if (count === 0) return 'No new cards';
  return count === 1 ? '1 new card' : `${count} new cards`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  top: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  topSide: { flex: 1, flexDirection: 'row' },
  topRight: { justifyContent: 'flex-end' },
  close: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: '#e2c8b0',
  },
  closeText: { color: '#5a3b2e', fontSize: 14, fontFamily: Font.semibold },
  payment: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#eef7e8',
    borderWidth: 1,
    borderColor: '#b9dcab',
  },
  paymentCoins: { backgroundColor: '#fff6dc', borderColor: '#efd08a' },
  paymentRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  paymentText: { color: '#5a3b2e', fontSize: 14, fontFamily: Font.bold },
  lucky: {
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#fff4cf',
    borderWidth: 2,
    borderColor: '#f2c94c',
  },
  luckyText: { color: '#8a5a12', fontSize: 17, fontFamily: Font.bold },
  luckyInline: { color: '#b07a12' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 10 },
  // On a light panel, so its muted lines stay readable over the dimmed screen.
  lookInfo: {
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(253,243,231,0.94)',
  },
  newTag: {
    color: 'white',
    fontSize: 12,
    fontFamily: Font.bold,
    backgroundColor: '#e2577a',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  headline: { color: '#5a3b2e', fontSize: 18, fontFamily: Font.bold, textAlign: 'center' },
  hint: { color: '#8a6f5c', fontSize: 15, fontFamily: Font.regular, textAlign: 'center', paddingHorizontal: 24 },
  note: { color: '#8a6f5c', fontSize: 14, fontFamily: Font.regular, textAlign: 'center', paddingHorizontal: 24, fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', gap: 6 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { backgroundColor: '#c0603f', paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999 },
  buttonText: { color: 'white', fontSize: 16, fontFamily: Font.semibold },
  buttonQuiet: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: 'white',
    borderWidth: 1.5,
    borderColor: '#c0603f',
  },
  buttonQuietText: { color: '#c0603f', fontSize: 16, fontFamily: Font.semibold },
});
