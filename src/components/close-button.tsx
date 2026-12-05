import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Font } from '@/features/fonts/fonts';

/** Top-left Close for modal screens. Same as the system back button. */
export function CloseButton() {
  return (
    <Pressable
      onPress={() => router.back()}
      hitSlop={12}
      style={styles.button}
      accessibilityRole="button"
      accessibilityLabel="Close">
      <Text style={styles.text}>Close</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    marginLeft: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: '#e2c8b0',
  },
  text: { color: '#5a3b2e', fontSize: 14, fontFamily: Font.semibold },
});
