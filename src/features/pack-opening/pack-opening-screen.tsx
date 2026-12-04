import { Canvas, Circle, Fill, Group, LinearGradient, RadialGradient, useClock, vec } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  Easing,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useCardFonts } from '@/features/cards/card-face';
import type { Tilt } from '@/features/cards/card-view';
import type { CardDef } from '@/features/cards/types';
import { useCardArt } from '@/features/cards/use-card-art';
import { useDeviceTilt } from '@/features/cards/use-device-tilt';
import { progressInSet } from '@/game/collection';
import type { OpenedPack } from '@/game/game-state';
import { GAME_RULES, PACK_SIZE } from '@/game/rules';
import { useGameStore } from '@/game/store';
import { usePackSupply } from '@/game/use-pack-supply';

import { BURST_MS, BurstParticles, MAX_PARTICLES, NORMAL_PARTICLES } from './burst-particles';
import { FrameStats } from './frame-stats';
import { computeLayout } from './layout';
import { clamp, clamp01 } from './motion';
import { PackCard } from './pack-card';
import { SealedPack, TEAR_LINE } from './sealed-pack';

const Phase = { Sealed: 0, Opening: 1, Revealing: 2, Done: 3 } as const;
type PhaseValue = (typeof Phase)[keyof typeof Phase];

const OPEN_MS = 1100;
const FLIP_MS = 520;
const MOVE_MS = 420;
const SPREAD_MS = 650;
/** All cards are in the tray at this step; one more step spreads them out. */
const SPREAD_STEP = PACK_SIZE * 2;
const LAST_STEP = SPREAD_STEP + 1;

const GLOW: Record<CardDef['finish'], string | null> = {
  plain: null,
  goldFrame: '#ffcf5a',
  holo: '#e9a8ff',
};

/** Special finishes wait face down (glowing) for a tap; plain cards flip on their own. */
const needsTapFlags = (cards: CardDef[]) => cards.map((c) => (c.finish === 'plain' ? 0 : 1));

/** NEW goes on the first copy of each card the player didn't own before this pack. */
const isNewAt = (pack: OpenedPack, index: number) => {
  const id = pack.cards[index].id;
  return pack.newCardIds.includes(id) && pack.cards.findIndex((c) => c.id === id) === index;
};

const NO_CARDS: CardDef[] = [];

/**
 * The pack screen: tear open a free pack, reveal its cards, then a spread.
 * Tearing spends the pack from the saved game. It started as the renderer
 * test, so the frame-rate pill and the stress toggles are still here.
 *
 * Everything is drawn in one Skia canvas. Animation state lives in shared
 * values and the gesture runs on the UI thread, so the JS thread is idle
 * during the sequence; React only re-renders when a pack is opened, the pack
 * supply changes or a test toggle changes.
 */
export function PackOpeningScreen() {
  // Measure the root view rather than trust the window size: the tab bar takes
  // part of the screen, and on Android the window size can leave out the
  // navigation bar.
  const windowSize = useWindowDimensions();
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const { width, height } = measured ?? windowSize;
  // Only the top inset: on Android the tab bar keeps the screen clear of the
  // bottom edge. (On iOS native tabs overlay the content; handle that with iOS.)
  const insets = useSafeAreaInsets();
  const layout = useMemo(() => computeLayout(width, height, insets.top, 0), [width, height, insets.top]);
  const fonts = useCardFonts(layout.cardW);

  // The pack on stage once it's torn open; null while it's still sealed.
  const [pack, setPack] = useState<OpenedPack | null>(null);
  const cards = pack?.cards ?? NO_CARDS;
  const supply = usePackSupply();
  const collection = useGameStore((s) => s.collection);
  const progress = progressInSet(collection, GAME_RULES.set);
  const [uiPhase, setUiPhase] = useState<PhaseValue>(Phase.Sealed);
  const [allHolo, setAllHolo] = useState(false);
  const [cachedArt, setCachedArt] = useState(true);
  const [moreConfetti, setMoreConfetti] = useState(false);
  const [autoSwayOn, setAutoSwayOn] = useState(false);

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
  const needsTap = useSharedValue<number[]>([]);
  const canOpen = useSharedValue(false);
  const dragTilt = useSharedValue<Tilt>({ x: 0, y: 0 });
  const touchStart = useSharedValue({ x: 0, y: 0, t: 0 });
  const lastPan = useSharedValue({ vx: 0 });

  useEffect(() => {
    canOpen.set(supply.ready > 0);
  }, [canOpen, supply.ready]);

  // A sealed pack the player can't open yet is dimmed.
  const sealedOpacity = useDerivedValue(() => (phase.get() !== Phase.Sealed || canOpen.get() ? 1 : 0.45));

  useAnimatedReaction(
    () => phase.get(),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(setUiPhase, current);
    },
  );

  const goTo = (target: number, duration: number) => {
    'worklet';
    stepTarget.set(target);
    step.set(withTiming(target, { duration, easing: Easing.linear }));
  };

  const resetStage = () => {
    setPack(null);
    needsTap.set([]);
    tear.set(0);
    opened.set(0);
    burst.set(0);
    step.set(0);
    stepTarget.set(0);
    dragTilt.set({ x: 0, y: 0 });
    phase.set(Phase.Sealed);
  };

  // Runs on the JS thread once the tear is committed. The cards stay face down
  // until they finish rising (over a second later), so their art has time to render.
  const spendPack = () => {
    const result = useGameStore.getState().openPack();
    if (!result) {
      resetStage();
      return;
    }
    setPack(result);
    needsTap.set(needsTapFlags(result.cards));
  };

  const startOpening = () => {
    'worklet';
    if (phase.get() !== Phase.Sealed || !canOpen.get()) return;
    phase.set(Phase.Opening);
    scheduleOnRN(spendPack);
    tear.set(
      withTiming(1, { duration: 160 }, (finished) => {
        if (!finished) return;
        burst.set(0);
        burst.set(withTiming(1, { duration: BURST_MS, easing: Easing.linear }));
        opened.set(
          withTiming(1, { duration: OPEN_MS, easing: Easing.linear }, (done) => {
            if (!done) return;
            phase.set(Phase.Revealing);
            if (needsTap.get()[0] === 0) goTo(1, FLIP_MS);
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
    // Top card is face up: send it to the tray.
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
    } else if (needsTap.get()[next] === 0) {
      stepTarget.set(s + 2);
      step.set(
        withSequence(
          withTiming(s + 1, { duration: MOVE_MS, easing: Easing.linear }),
          withTiming(s + 2, { duration: FLIP_MS, easing: Easing.linear }),
        ),
      );
    } else {
      goTo(s + 1, MOVE_MS);
    }
  };

  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      'worklet';
      touchStart.set({ x: e.x, y: e.y, t: Date.now() });
      lastPan.set({ vx: 0 });
    },
    onUpdate: (e) => {
      'worklet';
      lastPan.set({ vx: e.velocityX });
      const ph = phase.get();
      if (ph === Phase.Sealed) {
        if (canOpen.get()) tear.set(clamp01(e.translationX / (layout.packW * 0.85)));
      } else if (ph === Phase.Revealing || ph === Phase.Done) {
        dragTilt.set({ x: clamp(e.translationX / 140, -1, 1), y: clamp(e.translationY / 140, -1, 1) });
      }
    },
    onFinalize: (e) => {
      'worklet';
      const start = touchStart.get();
      const isTap = Math.hypot(e.x - start.x, e.y - start.y) < 12 && Date.now() - start.t < 450;
      const vx = lastPan.get().vx;
      const ph = phase.get();
      if (ph === Phase.Sealed) {
        if (isTap || tear.get() > 0.45 || (vx > 700 && tear.get() > 0.12)) startOpening();
        else tear.set(withSpring(0));
        return;
      }
      if (ph === Phase.Revealing && (isTap || Math.abs(vx) > 900)) advance();
      dragTilt.set(withSpring({ x: 0, y: 0 }));
    },
  });

  const resetSave = () => {
    useGameStore.getState().resetSave();
    resetStage();
  };

  const toggle = (setter: (v: boolean) => void, value: boolean, onChange?: (v: boolean) => void) => () => {
    setter(!value);
    onChange?.(!value);
  };

  const tearY = layout.stageY - layout.packH / 2 + layout.packH * TEAR_LINE;

  return (
    <View
      style={styles.root}
      onLayout={(e) => setMeasured({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <GestureDetector gesture={pan}>
        <Canvas style={StyleSheet.absoluteFill} opaque>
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
            <SealedPack layout={layout} tilt={deviceTilt} clock={clock} tear={tear} opened={opened} cachedArt={cachedArt} />
          </Group>

          {/* Drawn back to front so card 0 sits on top of the stack. */}
          {cards
            .map((card, index) => (
              <PackCard
                key={`${card.id}-${index}`}
                index={index}
                card={card}
                layout={layout}
                fonts={fonts}
                faceImage={cardArt.faces[card.id] ?? null}
                backImage={cardArt.back}
                holoStrength={card.finish === 'holo' ? 1 : allHolo ? 0.9 : 0}
                glowColor={GLOW[card.finish]}
                step={step}
                opened={opened}
                spreadStep={SPREAD_STEP}
                deviceTilt={deviceTilt}
                dragTilt={dragTilt}
                clock={clock}
                isNew={pack !== null && isNewAt(pack, index)}
              />
            ))
            .reverse()}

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
        <FrameStats tiltSource={tiltSource} />
        {(uiPhase === Phase.Sealed || uiPhase === Phase.Done) && (
          <Pressable
            style={styles.status}
            onPress={() => router.push('/odds')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityHint="Shows the pack odds">
            <Text style={styles.statusStrong}>
              {uiPhase === Phase.Done
                ? newCardsLabel(pack?.newCardIds.length ?? 0)
                : supply.ready > 0
                  ? `${supply.ready} ${supply.ready === 1 ? 'pack' : 'packs'} ready`
                  : 'No packs ready'}
            </Text>
            <Text style={styles.statusText}>
              {progress.owned} / {progress.total} collected
            </Text>
            <Text style={styles.statusLink}>Pack odds ›</Text>
          </Pressable>
        )}
      </View>

      <View style={[styles.bottom, { paddingBottom: 10 }]} pointerEvents="box-none">
        {uiPhase === Phase.Done ? (
          <Pressable style={styles.button} onPress={resetStage}>
            <Text style={styles.buttonText}>{supply.ready > 0 ? 'Open another pack' : 'Done'}</Text>
          </Pressable>
        ) : (
          <Text style={styles.hint}>
            {uiPhase === Phase.Sealed ? (
              supply.ready > 0 ? (
                'Swipe across the top to open, or tap'
              ) : supply.nextPackAt !== null ? (
                <>
                  Next pack in <Countdown to={supply.nextPackAt} />
                </>
              ) : (
                ' '
              )
            ) : uiPhase === Phase.Revealing ? (
              'Tap to reveal · tilt your phone or drag to inspect'
            ) : (
              ' '
            )}
          </Text>
        )}
        <View style={styles.toggles}>
          <Chip label="Cached art" on={cachedArt} onPress={toggle(setCachedArt, cachedArt)} />
          <Chip label="All holo" on={allHolo} onPress={toggle(setAllHolo, allHolo)} />
          <Chip
            label="3× confetti"
            on={moreConfetti}
            onPress={toggle(setMoreConfetti, moreConfetti, (v) => particleCount.set(v ? MAX_PARTICLES : NORMAL_PARTICLES))}
          />
          <Chip
            label="Auto-sway"
            on={autoSwayOn}
            onPress={toggle(setAutoSwayOn, autoSwayOn, (v) => autoSway.set(v))}
          />
        </View>
        <View style={styles.toggles}>
          <Chip label="Refill packs" on={false} onPress={() => useGameStore.getState().refillPacks()} />
          <Chip label="Reset save" on={false} onPress={resetSave} />
        </View>
      </View>
    </View>
  );
}

function newCardsLabel(count: number): string {
  if (count === 0) return 'No new cards';
  return count === 1 ? '1 new card' : `${count} new cards`;
}

/** Time left until `to`, as h:mm:ss, ticking every second. */
function Countdown({ to }: { to: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const total = Math.max(0, Math.ceil((to - now) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return <>{h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`}</>;
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]} hitSlop={4}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  top: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  status: { alignItems: 'flex-end' },
  statusStrong: { color: '#5a3b2e', fontSize: 13, fontWeight: '700' },
  statusText: { color: '#8a6f5c', fontSize: 12, fontWeight: '500' },
  statusLink: { color: '#c0603f', fontSize: 12, fontWeight: '700', marginTop: 2 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 12 },
  hint: { color: '#8a6f5c', fontSize: 15, fontWeight: '500', textAlign: 'center', paddingHorizontal: 24 },
  button: { backgroundColor: '#e8a07e', paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999 },
  buttonText: { color: 'white', fontSize: 16, fontWeight: '700' },
  toggles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2c8b0',
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  chipOn: { backgroundColor: '#5a3b2e', borderColor: '#5a3b2e' },
  chipText: { color: '#5a3b2e', fontSize: 12, fontWeight: '600' },
  chipTextOn: { color: 'white' },
});
