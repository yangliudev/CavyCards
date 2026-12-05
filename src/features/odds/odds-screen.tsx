import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseButton } from '@/components/close-button';
import { formatCardNumber } from '@/features/cards/card-face';
import { formatPercent, rarityPips } from '@/features/cards/format';
import type { CardDef, Rarity } from '@/features/cards/types';
import { babyRarityOdds } from '@/game/breeding';
import { cardsByRarity, RARITIES } from '@/game/card-set';
import { copiesOf } from '@/game/collection';
import { cardOdds, chanceOfAtLeast, groupSlots, guaranteeStatus, packOdds } from '@/game/odds';
import type { PackTimerRules } from '@/game/pack-timer';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

const FINISH_NAME: Record<CardDef['finish'], string | null> = {
  plain: null,
  goldFrame: 'a gold frame',
  holo: 'holo foil',
};

/** "●●●○ cards have a gold frame", for each rarity whose cards all share a special finish. */
function finishNotes(byRarity: Record<Rarity, readonly CardDef[]>): string[] {
  return RARITIES.flatMap((r) => {
    const finishes = new Set(byRarity[r].map((card) => card.finish));
    const name = finishes.size === 1 ? FINISH_NAME[[...finishes][0]] : null;
    return name ? [`${rarityPips(r)} cards have ${name}.`] : [];
  });
}

function describeTimer(timer: PackTimerRules): string {
  const hours = timer.intervalMs / 3_600_000;
  const every = Number.isInteger(hours)
    ? `${hours} ${hours === 1 ? 'hour' : 'hours'}`
    : `${Math.round(timer.intervalMs / 60_000)} minutes`;
  return `You get a free pack every ${every}. Up to ${timer.maxStored} wait for you while you're away.`;
}

/**
 * The odds of every pack and every breeding, from the same functions the
 * draws use, so what it shows is exactly what happens. Cards the player hasn't found stay unnamed,
 * as in the binder.
 */
export function OddsScreen() {
  const insets = useSafeAreaInsets();
  const collection = useGameStore((s) => s.collection);
  const packsSince = useGameStore((s) => s.packsSince);
  const { set, pack, timer, breeding } = GAME_RULES;

  const byRarity = cardsByRarity(set);
  const rarities = RARITIES.filter((r) => byRarity[r].length > 0);
  const topRarity = rarities.at(-1);
  const slotGroups = groupSlots(packOdds(set, pack));
  const guarantees = guaranteeStatus(set, pack, packsSince);
  const cards = cardOdds(set, pack).sort((a, b) => a.card.number - b.card.number);
  const babyRarity = babyRarityOdds(set, breeding);
  const orBetter = (r: Rarity) => (r === topRarity ? rarityPips(r) : `${rarityPips(r)} or better`);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <CloseButton />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Text style={styles.title}>Odds</Text>
        <Text style={styles.lead}>
          {set.name} · {pack.slots.length} cards per pack
        </Text>

        <Section title="In each pack">
          {rarities
            .filter((r) => r > rarities[0])
            .map((r) => (
              <Row key={r} label={`At least one ${orBetter(r)}`} value={formatPercent(chanceOfAtLeast(set, pack, r))} />
            ))}
          {finishNotes(byRarity).map((note) => (
            <Text key={note} style={styles.note}>
              {note}
            </Text>
          ))}
        </Section>

        <Section title="Card by card">
          <View style={styles.tableRow}>
            <Text style={[styles.cellLabel, styles.headerText]}> </Text>
            {rarities.map((r) => (
              <Text key={r} style={[styles.cell, styles.headerText]}>
                {rarityPips(r)}
              </Text>
            ))}
          </View>
          {slotGroups.map((group) => (
            <View key={group.from} style={styles.tableRow}>
              <Text style={styles.cellLabel}>
                {group.from === group.to ? `Card ${group.from}` : `Cards ${group.from}–${group.to}`}
              </Text>
              {rarities.map((r) => (
                <Text key={r} style={styles.cell}>
                  {formatPercent(group.odds[r])}
                </Text>
              ))}
            </View>
          ))}
          <Text style={styles.note}>
            Cards are revealed in this order. Within a rarity, every card is equally likely.
          </Text>
        </Section>

        {guarantees.length > 0 && (
          <Section title="Guarantees">
            {guarantees.map((g) => (
              <View key={g.minRarity} style={styles.guarantee}>
                <Text style={styles.body}>
                  At least one {orBetter(g.minRarity)} in every {g.withinPacks} packs in a row.
                </Text>
                <Text style={styles.note}>
                  {g.packsLeft === 1 ? 'Your next pack has one for sure.' : `Yours comes within ${g.packsLeft} packs.`}
                </Text>
              </View>
            ))}
            <Text style={styles.note}>The odds above are for a single pack. Guarantees only ever add to them.</Text>
          </Section>
        )}

        <Section title="Every card">
          {cards.map(({ card, perPack }) => {
            const found = copiesOf(collection, card.id) > 0;
            return (
              <View key={card.id} style={styles.cardRow}>
                <Text style={styles.cardNumber}>{formatCardNumber(card.number)}</Text>
                <Text style={[styles.cardName, !found && styles.unknown]} numberOfLines={1}>
                  {found ? card.name : 'Not found yet'}
                </Text>
                <Text style={styles.cardPips}>{rarityPips(card.rarity)}</Text>
                <Text style={styles.cardValue}>{formatPercent(perPack)}</Text>
              </View>
            );
          })}
          <Text style={styles.note}>The chance of at least one copy in a pack.</Text>
        </Section>

        <Section title="Breeding">
          {rarities.map((r) => (
            <Row key={r} label={`A ${rarityPips(r)} baby`} value={formatPercent(babyRarity[r])} />
          ))}
          <Text style={styles.note}>
            A baby&apos;s rarity doesn&apos;t depend on its parents. Within that rarity, a card is likelier the more its
            hair type and coat pattern match the parents&apos;. The breeding screen shows the odds for each pair.
          </Text>
        </Section>

        <Section title="Free packs">
          <Text style={styles.body}>{describeTimer(timer)}</Text>
        </Section>
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.body}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const FAINT = '#b0967f';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 14 },
  title: { color: BROWN, fontSize: 28, fontWeight: '800' },
  lead: { color: MUTED, fontSize: 15, fontWeight: '600', marginTop: -8 },
  section: {
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#efdfcd',
    padding: 16,
    gap: 8,
  },
  sectionTitle: { color: BROWN, fontSize: 17, fontWeight: '700', marginBottom: 2 },
  body: { color: BROWN, fontSize: 15, flexShrink: 1 },
  value: { color: BROWN, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  note: { color: MUTED, fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  tableRow: { flexDirection: 'row', alignItems: 'center' },
  cellLabel: { flex: 1.4, color: BROWN, fontSize: 14, fontWeight: '600' },
  cell: { flex: 1, color: BROWN, fontSize: 14, textAlign: 'right', fontVariant: ['tabular-nums'] },
  headerText: { color: MUTED, fontSize: 11, fontWeight: '600' },
  guarantee: { gap: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardNumber: { width: 58, color: MUTED, fontSize: 13, fontVariant: ['tabular-nums'] },
  cardName: { flex: 1, color: BROWN, fontSize: 15, fontWeight: '600' },
  unknown: { color: FAINT, fontWeight: '400', fontStyle: 'italic' },
  cardPips: { color: '#e2577a', fontSize: 11, letterSpacing: 1 },
  cardValue: { width: 56, color: BROWN, fontSize: 15, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },
});
