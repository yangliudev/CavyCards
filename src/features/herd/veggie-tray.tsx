import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { VEGGIES, type Veggie } from '@/game/herd';

export const VEGGIE_ICON: Record<Veggie, string> = { carrot: '🥕', lettuce: '🥬', pepper: '🫑' };
const VEGGIE_NAME: Record<Veggie, string> = { carrot: 'Carrot', lettuce: 'Lettuce', pepper: 'Pepper' };

interface VeggieTrayProps {
  /** A veggie was let go at this point on screen (window coordinates). */
  onDrop: (veggie: Veggie, x: number, y: number) => void;
}

/** Three veggies to drag onto hungry guinea pigs. Each springs back to the tray when let go. */
export function VeggieTray({ onDrop }: VeggieTrayProps) {
  return (
    <View style={styles.tray}>
      {VEGGIES.map((veggie) => (
        <DraggableVeggie key={veggie} veggie={veggie} onDrop={onDrop} />
      ))}
    </View>
  );
}

function DraggableVeggie({ veggie, onDrop }: { veggie: Veggie; onDrop: VeggieTrayProps['onDrop'] }) {
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const lifted = useSharedValue(0);

  const pan = usePanGesture({
    minDistance: 0,
    onBegin: () => {
      'worklet';
      lifted.set(withSpring(1));
      scheduleOnRN(feel, 'tick');
    },
    onUpdate: (e) => {
      'worklet';
      dx.set(e.translationX);
      dy.set(e.translationY);
    },
    onFinalize: (e) => {
      'worklet';
      if (Math.hypot(dx.get(), dy.get()) > 20) scheduleOnRN(onDrop, veggie, e.absoluteX, e.absoluteY);
      dx.set(withSpring(0));
      dy.set(withSpring(0));
      lifted.set(withSpring(0));
    },
  });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: dx.get() }, { translateY: dy.get() }, { scale: 1 + lifted.get() * 0.35 }],
    zIndex: lifted.get() > 0.01 ? 10 : 0,
  }));

  return (
    <View style={styles.slot} accessibilityLabel={`${VEGGIE_NAME[veggie]}: drag it to a hungry guinea pig`}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.veggie, style]}>
          <Text style={styles.icon}>{VEGGIE_ICON[veggie]}</Text>
        </Animated.View>
      </GestureDetector>
      <Text style={styles.name}>{VEGGIE_NAME[veggie]}</Text>
    </View>
  );
}

const SIZE = 56;

const styles = StyleSheet.create({
  tray: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f6e2c4',
    borderWidth: 1,
    borderColor: '#e9cfa9',
  },
  slot: { alignItems: 'center', gap: 2 },
  veggie: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: '#fffaf2',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#e2c8a6',
  },
  icon: { fontSize: 30 },
  name: { color: '#8a6f5c', fontSize: 12, fontFamily: Font.medium },
});
