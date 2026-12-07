import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { Font } from '@/features/fonts/fonts';

const GOLD = '#f6c64f';
const RIM = '#cf9622';
const FACE = '#fbd874';
const SHINE = 'rgba(255,255,255,0.75)';

/**
 * A gold coin, drawn with views rather than an emoji so it looks the same on
 * every phone and lines up with the numbers beside it.
 */
export function Coin({ size = 18 }: { size?: number }) {
  const rim = Math.max(1, size * 0.09);
  const face = size * 0.6;
  return (
    <View
      style={[styles.coin, { width: size, height: size, borderRadius: size / 2, borderWidth: rim }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View style={[styles.face, { width: face, height: face, borderRadius: face / 2, borderWidth: Math.max(1, size * 0.07) }]} />
      <View
        style={[
          styles.shine,
          { width: size * 0.22, height: size * 0.14, borderRadius: size, top: size * 0.12, left: size * 0.16 },
        ]}
      />
    </View>
  );
}

/** "🪙 10" in a row: a coin and an amount, for buttons and labels. */
export function CoinAmount({
  amount,
  size = 16,
  style,
}: {
  amount: number | string;
  size?: number;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <View style={styles.amount} accessibilityLabel={`${amount} coins`}>
      <Coin size={size} />
      <Text style={[styles.amountText, style]}>{amount}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  coin: { backgroundColor: GOLD, borderColor: RIM, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  face: { backgroundColor: FACE, borderColor: '#e8ad35' },
  shine: { position: 'absolute', backgroundColor: SHINE, transform: [{ rotate: '-30deg' }] },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  amountText: { fontFamily: Font.bold, fontVariant: ['tabular-nums'], includeFontPadding: false },
});
