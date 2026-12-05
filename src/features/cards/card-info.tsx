import { StyleSheet, Text, View } from 'react-native';

import { Font } from '@/features/fonts/fonts';
import { comfortOf } from '@/game/herd';
import { GAME_RULES } from '@/game/rules';

import { formatCardNumber } from './card-face';
import { finishLabel, rarityPips } from './format';
import type { CardDef } from './types';

/**
 * A card's name and details under a large card: subtitle, number, rarity,
 * finish and copies owned, plus what an item adds to the pen.
 */
export function CardInfo({ card, copies }: { card: CardDef; copies: number }) {
  const finish = finishLabel(card.finish);
  return (
    <View style={styles.info}>
      <Text style={styles.name}>{card.name}</Text>
      <Text style={styles.detail}>
        {card.subtitle} · {formatCardNumber(card.number)}
      </Text>
      <Text style={styles.detail}>
        {rarityPips(card.rarity)}
        {finish ? ` · ${finish}` : ''} · {copies === 1 ? '1 copy' : `${copies} copies`}
      </Text>
      {card.kind === 'item' && (
        <Text style={styles.detail}>Adds {comfortOf(card, GAME_RULES.herd)} comfort to the herd&apos;s pen</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  info: { alignItems: 'center', gap: 4, paddingHorizontal: 24 },
  name: { color: '#4a3128', fontSize: 24, fontFamily: Font.semibold },
  detail: { color: '#8a6f5c', fontSize: 15, fontFamily: Font.regular, textAlign: 'center' },
});
