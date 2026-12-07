import { NativeTabs } from 'expo-router/native-tabs';

import { Font } from '@/features/fonts/fonts';
import { useHerdView } from '@/features/herd/herd-view';

const COLORS = {
  bar: '#fdf3e7',
  indicator: '#f6dcc8',
  idle: '#a88d78',
  active: '#5a3b2e',
};

export default function TabsLayout() {
  // The herd's pen can go fullscreen, tab bar and all.
  const hidden = useHerdView((s) => s.fullscreen);
  return (
    <NativeTabs
      hidden={hidden}
      backgroundColor={COLORS.bar}
      indicatorColor={COLORS.indicator}
      // Android's default ripple is blue, and it flashed across the bar when switching tabs quickly.
      rippleColor={COLORS.indicator}
      iconColor={{ default: COLORS.idle, selected: COLORS.active }}
      labelVisibilityMode="labeled"
      labelStyle={{
        default: { color: COLORS.idle, fontFamily: Font.medium },
        selected: { color: COLORS.active, fontFamily: Font.semibold },
      }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Packs</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="rectangle.stack.fill" md="style" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="herd">
        <NativeTabs.Trigger.Label>Herd</NativeTabs.Trigger.Label>
        {/* A guinea pig, drawn for the game: system icon sets only have paw prints, which say dog. */}
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tabIcons/guinea-pig.png')} renderingMode="template" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="binder">
        <NativeTabs.Trigger.Label>Binder</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book.closed.fill" md="collections_bookmark" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="breed">
        <NativeTabs.Trigger.Label>Breed</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="heart.fill" md="favorite" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
