import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseButton } from '@/components/close-button';
import { formatCardNumber } from '@/features/cards/card-face';
import { formatPercent, rarityPips } from '@/features/cards/format';
import type { CardDef, Rarity } from '@/features/cards/types';
import { Font } from '@/features/fonts/fonts';
import { babyRarityOdds } from '@/game/breeding';
import { cardsByRarity, RARITIES } from '@/game/card-set';
import { copiesOf } from '@/game/collection';
import { cardOdds, chanceOfAtLeast, groupSlots, guaranteeStatus, luckyPackOdds, packOdds, type SlotGroup } from '@/game/odds';
import { GAME_RULES, type GameRules } from '@/game/rules';
import { useGameStore } from '@/game/store';

const FINISH_NOTE: Record<CardDef['finish'], string | null> = {
  plain: null,
  goldFrame: 'have a gold frame',
  holo: 'have holo foil',
  fullArt: 'are full art',
};

/** "●●●○○ cards have a gold frame", for each rarity whose cards all share a special finish. */
function finishNotes(byRarity: Record<Rarity, readonly CardDef[]>): string[] {
  return RARITIES.flatMap((r) => {
    const finishes = new Set(byRarity[r].map((card) => card.finish));
    const note = finishes.size === 1 ? FINISH_NOTE[[...finishes][0]] : null;
    return note ? [`${rarityPips(r)} cards ${note}.`] : [];
  });
}

function describeEvery(ms: number): string {
  const hours = ms / 3_600_000;
  const days = hours / 24;
  if (Number.isInteger(days)) return `${days} ${days === 1 ? 'day' : 'days'}`;
  return Number.isInteger(hours) ? `${hours} ${hours === 1 ? 'hour' : 'hours'}` : `${Math.round(ms / 60_000)} minutes`;
}

function describeEarning({ timer, coins, herd, goals }: GameRules): string[] {
  const { perHour, comfort, perComfort, storeMs, basicsBonus } = herd.earning;
  const rates = RARITIES.map((r) => perHour[r]);
  const comforts = RARITIES.map((r) => comfort[r]);
  const grows = RARITIES.flatMap((r) => (herd.growMs[r] ? [herd.growMs[r]] : []));
  return [
    `You get a free pack every ${describeEvery(timer.intervalMs)}. Up to ${timer.maxStored} wait for you while you're away.`,
    `Extra packs cost ${coins.packPrice} coins. Your herd earns them on its own: each guinea pig ${Math.min(...rates)} to ${Math.max(...rates)} coins an hour, more for rarer ones. They wait in the pen to be collected, up to ${describeEvery(storeMs)}' worth.`,
    `Items in the pen add ${Math.min(...comforts)} to ${Math.max(...comforts)} comfort each, by rarity, and every point of comfort makes the herd earn ${Math.round(perComfort * 100)}% more. An area with all four basics (hay, water, food and a hideout) gets ${basicsBonus} times the comfort from its items.`,
    `A guinea pig given what it wants is happy for ${describeEvery(herd.happy.perNeedMs)} more, and happy guinea pigs earn and grow ${Math.round(herd.happy.boost * 100)}% faster. After ${describeEvery(Math.min(...grows))} to ${describeEvery(Math.max(...grows))} in the herd, by rarity, a guinea pig can evolve into a rarer one like it.`,
    `Daily goals pay ${goals.reward} coins each, and ${goals.bonus} more for finishing all ${goals.perDay}.`,
  ];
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
  const { set, pack, breeding } = GAME_RULES;

  const byRarity = cardsByRarity(set);
  const rarities = RARITIES.filter((r) => byRarity[r].length > 0);
  const topRarity = rarities.at(-1);
  const slotGroups = groupSlots(packOdds(set, pack));
  const lucky = luckyPackOdds(set, pack);
  const luckyGroups = lucky ? groupSlots(lucky) : null;
  const luckyChance = pack.lucky?.chance ?? 0;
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
          <SlotTable groups={slotGroups} rarities={rarities} />
          <Text style={styles.note}>
            Cards are revealed in this order. Within a rarity, every card is equally likely.
          </Text>
        </Section>

        {luckyGroups && (
          <Section title="Lucky packs">
            <Text style={styles.body}>
              About 1 in {Math.round(1 / luckyChance)} packs ({formatPercent(luckyChance)}) is a lucky pack, with these odds
              instead:
            </Text>
            <SlotTable groups={luckyGroups} rarities={rarities} />
            <Text style={styles.note}>The chances above and below already count lucky packs in.</Text>
          </Section>
        )}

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

        <Section title="Combining items">
          <Text style={styles.body}>
            {`${GAME_RULES.combine.copies} spare items of one rarity combine into an item one rarity up, each item of that rarity equally likely. Spares are copies beyond your first that aren't in the pen, so combining never uses your last copy or one you've placed. The combine screen on the Breed tab shows the odds.`}
          </Text>
        </Section>

        <Section title="Getting packs">
          {describeEarning(GAME_RULES).map((line) => (
            <Text key={line} style={styles.body}>
              {line}
            </Text>
          ))}
        </Section>
      </ScrollView>
    </View>
  );
}

/** Rarity odds for each card position, with runs of identical positions shown once. */
function SlotTable({ groups, rarities }: { groups: SlotGroup[]; rarities: Rarity[] }) {
  return (
    <>
      <View style={styles.tableRow}>
        <Text style={[styles.cellLabel, styles.headerText]}> </Text>
        {rarities.map((r) => (
          <Text key={r} style={[styles.cell, styles.headerText]}>
            {rarityPips(r)}
          </Text>
        ))}
      </View>
      {groups.map((group) => (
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
    </>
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
  title: { color: BROWN, fontSize: 28, fontFamily: Font.bold },
  lead: { color: MUTED, fontSize: 15, fontFamily: Font.medium, marginTop: -8 },
  section: {
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#efdfcd',
    padding: 16,
    gap: 8,
  },
  sectionTitle: { color: BROWN, fontSize: 17, fontFamily: Font.semibold, marginBottom: 2 },
  body: { fontFamily: Font.regular, color: BROWN, fontSize: 15, flexShrink: 1 },
  value: { color: BROWN, fontSize: 15, fontFamily: Font.semibold, fontVariant: ['tabular-nums'] },
  note: { fontFamily: Font.regular, color: MUTED, fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  tableRow: { flexDirection: 'row', alignItems: 'center' },
  cellLabel: { flex: 1.4, color: BROWN, fontSize: 14, fontFamily: Font.medium },
  cell: { fontFamily: Font.regular, flex: 1, color: BROWN, fontSize: 14, textAlign: 'right', fontVariant: ['tabular-nums'] },
  headerText: { color: MUTED, fontSize: 11, fontFamily: Font.medium },
  guarantee: { gap: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardNumber: { fontFamily: Font.regular, width: 58, color: MUTED, fontSize: 13, fontVariant: ['tabular-nums'] },
  cardName: { flex: 1, color: BROWN, fontSize: 15, fontFamily: Font.medium },
  unknown: { color: FAINT, fontFamily: Font.regular, fontStyle: 'italic' },
  cardPips: { color: '#e2577a', fontSize: 11, letterSpacing: 1 },
  cardValue: { width: 56, color: BROWN, fontSize: 15, fontFamily: Font.semibold, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
