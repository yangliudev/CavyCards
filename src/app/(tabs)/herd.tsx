import { StyleSheet, View } from 'react-native';

import { HerdScreen } from '@/features/herd/herd-screen';
import { useLingering } from '@/hooks/use-lingering';
import { useTabSelected } from '@/hooks/use-tab-selected';

/** How long the herd stays mounted after its tab is left. */
const LINGER_MS = 8000;

export default function HerdTab() {
  // Native tabs keep every tab mounted, and the herd wanders and checks for
  // new needs on timers. Mount it only while it's the picked tab, which it
  // stays under its own modals (decorating, choosing pigs, evolving), so
  // those don't reset it. It lingers a few seconds after the tab is left:
  // building the pen again on every flick between tabs flashed half-drawn
  // frames.
  const selected = useTabSelected('herd');
  const mounted = useLingering(selected, LINGER_MS);
  return mounted ? <HerdScreen /> : <View style={styles.idle} />;
}

const styles = StyleSheet.create({
  idle: { flex: 1, backgroundColor: '#fdf3e7' },
});
