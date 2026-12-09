import type { ErrorBoundaryProps } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Font } from '@/features/fonts/fonts';

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';

/**
 * What the player sees if a screen crashes, instead of a blank screen. The
 * game is saved after every change, so trying again picks up where they were.
 * Kept plain (no Skia, no game state) so it can't fail the same way.
 */
export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  console.error('A screen crashed.', error);
  return (
    <View style={styles.root}>
      <Text style={styles.face}>(•ᴗ•)?</Text>
      <Text style={styles.title}>Oops! Something went wrong</Text>
      <Text style={styles.body}>Your cards and herd are safe. Let’s try that again.</Text>
      <Pressable onPress={retry} style={({ pressed }) => [styles.button, pressed && styles.pressed]} accessibilityRole="button">
        <Text style={styles.buttonText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32, backgroundColor: '#fdf3e7' },
  face: { color: MUTED, fontSize: 40 },
  title: { color: BROWN, fontSize: 22, fontFamily: Font.bold, textAlign: 'center' },
  body: { color: MUTED, fontSize: 16, fontFamily: Font.regular, textAlign: 'center' },
  button: { marginTop: 8, backgroundColor: ACCENT, paddingHorizontal: 28, paddingVertical: 13, borderRadius: 999 },
  pressed: { opacity: 0.85 },
  buttonText: { color: 'white', fontSize: 16, fontFamily: Font.bold },
});
