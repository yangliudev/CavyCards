import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BREED_NAME, PATTERN_NAME } from '@/features/cards/format';
import type { Breed, CoatPattern, Rarity } from '@/features/cards/types';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { BASIC_ICON } from '@/features/herd/basics';
import {
  filterCount,
  isFiltering,
  toggleChoice,
  withShow,
  withType,
  type CardFilter,
  type Show,
  type TypeFilter,
} from '@/game/card-filter';
import { pigsOf, RARITIES, type CardSet } from '@/game/card-set';
import { PEN_BASICS, type PenBasic } from '@/game/herd';

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const FAINT = '#b0967f';
const PINK = '#e2577a';
const ACCENT = '#c0603f';
const TRACK = '#f1e2d2';

const SHOWS: { value: Show; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'found', label: 'Found' },
  { value: 'missing', label: 'Missing' },
  { value: 'spares', label: 'Spares' },
];

const TYPES: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'pig', label: 'Guinea pigs' },
  { value: 'item', label: 'Items' },
];

const BASIC_LABEL: Record<PenBasic, string> = { hay: 'Hay', water: 'Water', food: 'Food', hideout: 'Hideout' };

const pips = (rarity: Rarity) => '●'.repeat(rarity);

/** All, found, missing or spare cards: always on show above the binder. */
export function ShowSwitch({ filter, onChange }: { filter: CardFilter; onChange: (filter: CardFilter) => void }) {
  return (
    <View style={styles.switch} accessibilityRole="tablist">
      {SHOWS.map(({ value, label }) => {
        const on = filter.show === value;
        return (
          <Pressable
            key={value}
            onPress={() => {
              if (on) return;
              feel('tick');
              onChange(withShow(filter, value));
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.switchOption, on && styles.switchOn]}>
            <Text style={[styles.switchText, on && styles.switchTextOn]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface FilterBarProps {
  filter: CardFilter;
  open: boolean;
  onToggle: () => void;
  onClear: () => void;
  /** Cards showing, and in the set. */
  shown: number;
  total: number;
}

/** The Filters button, with how many are set, a way to clear them, and how many cards show. */
export function FilterBar({ filter, open, onToggle, onClear, shown, total }: FilterBarProps) {
  const count = filterCount(filter);
  return (
    <View style={styles.bar}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={count > 0 ? `Filters, ${count} set` : 'Filters'}
        style={({ pressed }) => [styles.filterButton, (open || count > 0) && styles.filterButtonOn, pressed && styles.pressed]}>
        <Text style={[styles.filterText, (open || count > 0) && styles.filterTextOn]}>Filters</Text>
        {count > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{count}</Text>
          </View>
        )}
        <Text style={[styles.chevron, (open || count > 0) && styles.filterTextOn, open && styles.chevronOpen]}>›</Text>
      </Pressable>
      {isFiltering(filter) && (
        <Pressable onPress={onClear} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.clear}>Clear</Text>
        </Pressable>
      )}
      <Text style={styles.result}>{shown === total ? `${total} cards` : `${shown} of ${total} cards`}</Text>
    </View>
  );
}

/** What's set, in a line, for when the panel is closed: "Guinea pigs · ●●● · Silkie, Texel". */
export function filterSummary(filter: CardFilter): string {
  const parts: string[] = [];
  if (filter.type !== 'all') parts.push(TYPES.find((t) => t.value === filter.type)?.label ?? '');
  if (filter.rarities.length > 0) parts.push([...filter.rarities].sort((a, b) => a - b).map(pips).join(', '));
  if (filter.breeds.length > 0) parts.push(filter.breeds.map((b) => BREED_NAME[b]).join(', '));
  if (filter.patterns.length > 0) parts.push(filter.patterns.map((p) => PATTERN_NAME[p]).join(', '));
  if (filter.basics.length > 0) parts.push(filter.basics.map((b) => BASIC_LABEL[b]).join(', '));
  return parts.join(' · ');
}

interface FilterPanelProps {
  filter: CardFilter;
  set: CardSet;
  onChange: (filter: CardFilter) => void;
}

/**
 * Every filter beyond found and missing: type, rarity, and the looks (hair
 * and coat for guinea pigs, pen basic for items). The looks only match cards
 * the player has found, so they're off while showing missing cards.
 */
export function FilterPanel({ filter, set, onChange }: FilterPanelProps) {
  const change = (next: CardFilter) => {
    feel('tick');
    onChange(next);
  };
  // Only the hair types and coats the set has, in a fixed order.
  const pigs = pigsOf(set);
  const breeds = (Object.keys(BREED_NAME) as Breed[]).filter((b) => pigs.some((p) => p.look.breed === b));
  const patterns = (Object.keys(PATTERN_NAME) as CoatPattern[]).filter((p) => pigs.some((pig) => pig.look.pattern === p));
  const looksOff = filter.show === 'missing';
  const showPigLooks = filter.type !== 'item';
  const showItemLooks = filter.type !== 'pig';

  return (
    <View style={styles.panel}>
      <Section title="Type">
        {TYPES.map(({ value, label }) => (
          <Chip key={value} label={label} on={filter.type === value} onPress={() => change(withType(filter, value))} />
        ))}
      </Section>

      <Section title="Rarity">
        {RARITIES.map((rarity) => (
          <Chip
            key={rarity}
            label={pips(rarity)}
            accessibilityLabel={`${rarity} ${rarity === 1 ? 'pip' : 'pips'}`}
            pips
            on={filter.rarities.includes(rarity)}
            onPress={() => change(toggleChoice(filter, 'rarities', rarity))}
          />
        ))}
      </Section>

      <Text style={styles.note}>
        {looksOff
          ? 'Hair, coat and pen basic stay a surprise until you find a card, so they’re off while showing missing cards.'
          : 'Hair, coat and pen basic only match cards you’ve found.'}
      </Text>

      {showPigLooks && (
        <Section title="Hair" disabled={looksOff}>
          {breeds.map((breed) => (
            <Chip
              key={breed}
              label={BREED_NAME[breed]}
              on={filter.breeds.includes(breed)}
              disabled={looksOff}
              onPress={() => change(toggleChoice(filter, 'breeds', breed))}
            />
          ))}
        </Section>
      )}

      {showPigLooks && (
        <Section title="Coat" disabled={looksOff}>
          {patterns.map((pattern) => (
            <Chip
              key={pattern}
              label={PATTERN_NAME[pattern]}
              on={filter.patterns.includes(pattern)}
              disabled={looksOff}
              onPress={() => change(toggleChoice(filter, 'patterns', pattern))}
            />
          ))}
        </Section>
      )}

      {showItemLooks && (
        <Section title="Pen basic" disabled={looksOff}>
          {PEN_BASICS.map((basic) => (
            <Chip
              key={basic}
              label={`${BASIC_ICON[basic]} ${BASIC_LABEL[basic]}`}
              on={filter.basics.includes(basic)}
              disabled={looksOff}
              onPress={() => change(toggleChoice(filter, 'basics', basic))}
            />
          ))}
        </Section>
      )}
    </View>
  );
}

function Section({ title, disabled = false, children }: { title: string; disabled?: boolean; children: ReactNode }) {
  return (
    <View style={[styles.section, disabled && styles.sectionOff]}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

interface ChipProps {
  label: string;
  on: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** The label is rarity pips, drawn in pink. */
  pips?: boolean;
  accessibilityLabel?: string;
}

function Chip({ label, on, onPress, disabled = false, pips: isPips = false, accessibilityLabel }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on, disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}>
      <Text style={[styles.chipText, isPips && styles.chipPips, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  switch: { flexDirection: 'row', padding: 4, borderRadius: 999, backgroundColor: TRACK, marginTop: 8 },
  switchOption: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 999 },
  switchOn: { backgroundColor: 'white' },
  switchText: { color: MUTED, fontSize: 14, fontFamily: Font.semibold },
  switchTextOn: { color: BROWN, fontFamily: Font.bold },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4 },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#e3cdb8',
  },
  filterButtonOn: { borderColor: ACCENT, backgroundColor: '#fbe9df' },
  filterText: { color: MUTED, fontSize: 14, fontFamily: Font.semibold },
  filterTextOn: { color: ACCENT },
  chevron: { color: MUTED, fontSize: 18, lineHeight: 20, fontFamily: Font.bold, transform: [{ rotate: '90deg' }] },
  chevronOpen: { transform: [{ rotate: '-90deg' }] },
  badge: { minWidth: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: ACCENT, alignItems: 'center' },
  badgeText: { color: 'white', fontSize: 12, fontFamily: Font.bold },
  clear: { color: ACCENT, fontSize: 14, fontFamily: Font.semibold },
  result: { flex: 1, textAlign: 'right', color: MUTED, fontSize: 13, fontFamily: Font.regular, fontVariant: ['tabular-nums'] },
  panel: {
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#efdfcd',
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  section: { gap: 6 },
  sectionOff: { opacity: 0.4 },
  sectionTitle: { color: MUTED, fontSize: 13, fontFamily: Font.semibold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#f4e7d9' },
  chipOn: { backgroundColor: ACCENT },
  chipText: { color: BROWN, fontSize: 13, fontFamily: Font.medium },
  chipPips: { color: PINK, letterSpacing: 1 },
  chipTextOn: { color: 'white' },
  note: { color: FAINT, fontSize: 12, fontFamily: Font.regular },
  pressed: { opacity: 0.75 },
});
