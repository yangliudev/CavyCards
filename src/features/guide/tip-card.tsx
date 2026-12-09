import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';

import { useGuide } from './guide-store';
import { TIPS, type GuideMark } from './tips';

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';

interface Button {
  label: string;
  onPress: () => void;
}

/**
 * A guide tip: a short title and line, "Got it" to dismiss it for good, and
 * sometimes a button to go where it points. `buttons` replaces both, for a
 * tip that asks a question.
 */
export function TipCard({ tip, buttons }: { tip: Exclude<GuideMark, 'visitedHerd'>; buttons?: Button[] }) {
  const { title, body, action } = TIPS[tip];
  const dismiss = () => {
    feel('tick');
    useGuide.getState().mark(tip);
  };
  return <TipBox title={title} body={body} buttons={buttons ?? defaultButtons(dismiss, action)} />;
}

function defaultButtons(dismiss: () => void, action: (typeof TIPS)[keyof typeof TIPS]['action']): Button[] {
  const gotIt = { label: 'Got it', onPress: dismiss };
  if (!action) return [gotIt];
  return [
    gotIt,
    {
      label: action.label,
      onPress: () => {
        dismiss();
        router.navigate(action.href);
      },
    },
  ];
}

/** The card itself, for tips not in TIPS too. The last button is the main one. */
export function TipBox({ title, body, buttons }: { title: string; body: string; buttons: Button[] }) {
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(150)} style={styles.card} accessibilityLiveRegion="polite">
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      <View style={styles.buttons}>
        {buttons.map((button, index) => {
          const main = buttons.length > 1 && index === buttons.length - 1;
          return (
            <Pressable
              key={button.label}
              onPress={button.onPress}
              hitSlop={6}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, main && styles.mainButton, pressed && styles.pressed]}>
              <Text style={[styles.buttonText, main && styles.mainButtonText]}>{button.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 4,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    borderRadius: 16,
    backgroundColor: '#fffaf3',
    borderWidth: 1.5,
    borderColor: '#f0c9ae',
  },
  title: { color: BROWN, fontSize: 15, fontFamily: Font.bold },
  body: { color: MUTED, fontSize: 14, lineHeight: 19, fontFamily: Font.regular },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 4 },
  button: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  mainButton: { backgroundColor: ACCENT },
  pressed: { opacity: 0.8 },
  buttonText: { color: ACCENT, fontSize: 14, fontFamily: Font.bold },
  mainButtonText: { color: 'white' },
});
