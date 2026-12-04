import { Canvas, Circle, Fill, LinearGradient, RadialGradient, useClock, vec } from '@shopify/react-native-skia';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  Easing,
  useAnimatedReaction,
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

import { BURST_MS, BurstParticles, MAX_PARTICLES, NORMAL_PARTICLES } from './burst-particles';
import { FrameStats } from './frame-stats';
import { computeLayout } from './layout';
import { clamp, clamp01 } from './motion';
import { PackCard } from './pack-card';
import { drawTestPack, PACK_SIZE } from './sample-pack';
import { SealedPack, TEAR_LINE } from './sealed-pack';
import { useDeviceTilt } from './use-device-tilt';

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
const needsTapFlags = (pack: CardDef[]) => pack.map((c) => (c.finish === 'plain' ? 0 : 1));

/**
 * Renderer test: one pack opening with tilting holographic cards.
 *
 * Everything is drawn in one Skia canvas. Animation state lives in shared
 * values and the gesture runs on the UI thread, so the JS thread is idle
 * during the sequence; React only re-renders when a new pack is drawn or a
 * test toggle changes.
 */
export function PackOpeningScreen() {
  // Measure the root view: on Android edge-to-edge the window size leaves out
  // the navigation bar, but this screen draws behind it.
  const windowSize = useWindowDimensions();
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const { width, height } = measured ?? windowSize;
  const insets = useSafeAreaInsets();
  const layout = useMemo(
    () => computeLayout(width, height, insets.top, insets.bottom),
    [width, height, insets.top, insets.bottom],
  );
  const fonts = useCardFonts(layout.cardW);

  const [pack, setPack] = useState(drawTestPack);
  const [uiPhase, setUiPhase] = useState<PhaseValue>(Phase.Sealed);
  const [allHolo, setAllHolo] = useState(false);
  const [cachedArt, setCachedArt] = useState(true);
  const [moreConfetti, setMoreConfetti] = useState(false);
  const [autoSwayOn, setAutoSwayOn] = useState(false);

  const autoSway = useSharedValue(false);
  const particleCount = useSharedValue(NORMAL_PARTICLES);
  const { tilt: deviceTilt, source: tiltSource } = useDeviceTilt(autoSway);
  const clock = useClock();
  const cardArt = useCardArt(pack, layout.cardW, fonts, cachedArt);

  const phase = useSharedValue<PhaseValue>(Phase.Sealed);
  const tear = useSharedValue(0);
  const opened = useSharedValue(0);
  const burst = useSharedValue(0);
  const step = useSharedValue(0);
  const stepTarget = useSharedValue(0);
  const needsTap = useSharedValue(needsTapFlags(pack));
  const dragTilt = useSharedValue<Tilt>({ x: 0, y: 0 });
  const touchStart = useSharedValue({ x: 0, y: 0, t: 0 });
  const lastPan = useSharedValue({ vx: 0 });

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

  const openPack = () => {
    'worklet';
    if (phase.get() !== Phase.Sealed) return;
    phase.set(Phase.Opening);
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
        tear.set(clamp01(e.translationX / (layout.packW * 0.85)));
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
        if (isTap || tear.get() > 0.45 || (vx > 700 && tear.get() > 0.12)) openPack();
        else tear.set(withSpring(0));
        return;
      }
      if (ph === Phase.Revealing && (isTap || Math.abs(vx) > 900)) advance();
      dragTilt.set(withSpring({ x: 0, y: 0 }));
    },
  });

  const openAnother = () => {
    const next = drawTestPack();
    setPack(next);
    needsTap.set(needsTapFlags(next));
    tear.set(0);
    opened.set(0);
    burst.set(0);
    step.set(0);
    stepTarget.set(0);
    dragTilt.set({ x: 0, y: 0 });
    phase.set(Phase.Sealed);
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

          <SealedPack layout={layout} tilt={deviceTilt} clock={clock} tear={tear} opened={opened} cachedArt={cachedArt} />

          {/* Drawn back to front so card 0 sits on top of the stack. */}
          {pack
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

      <View style={[styles.top, { top: insets.top + 8 }]} pointerEvents="none">
        <FrameStats tiltSource={tiltSource} />
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 10 }]} pointerEvents="box-none">
        {uiPhase === Phase.Done ? (
          <Pressable style={styles.button} onPress={openAnother}>
            <Text style={styles.buttonText}>Open another pack</Text>
          </Pressable>
        ) : (
          <Text style={styles.hint}>
            {uiPhase === Phase.Sealed
              ? 'Swipe across the top to open, or tap'
              : uiPhase === Phase.Revealing
                ? 'Tap to reveal · tilt your phone or drag to inspect'
                : ' '}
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
      </View>
    </View>
  );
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
  top: { position: 'absolute', left: 12, right: 12 },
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
