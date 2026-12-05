import { StyleSheet, View } from 'react-native';

import { HerdScreen } from '@/features/herd/herd-screen';
import { useTabSelected } from '@/hooks/use-tab-selected';

export default function HerdTab() {
  // Native tabs keep every tab mounted, and the herd wanders and checks for
  // new needs on timers. Mount it only while it's the picked tab, which it
  // stays under its own modals (decorating, choosing pigs, evolving), so
  // those don't reset it.
  const selected = useTabSelected('herd');
  return selected ? <HerdScreen /> : <View style={styles.idle} />;
}

const styles = StyleSheet.create({
  idle: { flex: 1, backgroundColor: '#fdf3e7' },
});
