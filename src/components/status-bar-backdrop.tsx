import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * A strip of the page's color behind the status bar, for screens whose list
 * scrolls under it, so the clock and icons stay on a clean background.
 */
export function StatusBarBackdrop({ color }: { color: string }) {
  const { top } = useSafeAreaInsets();
  return <View pointerEvents="none" style={[styles.strip, { height: top, backgroundColor: color }]} />;
}

const styles = StyleSheet.create({
  strip: { position: 'absolute', top: 0, left: 0, right: 0 },
});
