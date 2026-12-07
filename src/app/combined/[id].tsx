import { useLocalSearchParams } from 'expo-router';

import type { Rarity } from '@/features/cards/types';
import { BabyScreen } from '@/features/breeding/baby-screen';
import { feel } from '@/features/feel/haptics';
import { combinesLeft } from '@/game/combine';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

export default function CombinedRoute() {
  const { id, new: isNew, rarity } = useLocalSearchParams<{ id: string; new?: string; rarity?: string }>();
  const from = Number(rarity) as Rarity;
  const left = useGameStore((s) => (from ? combinesLeft(s.collection, s.pen, GAME_RULES.set, from, GAME_RULES.combine) : 0));
  const again = from
    ? {
        label: 'Combine again',
        left,
        run: () => {
          const combined = useGameStore.getState().combineItems(from);
          if (!combined) return null;
          feel('success');
          return { cardId: combined.card.id, isNew: combined.isNew };
        },
      }
    : undefined;
  return <BabyScreen cardId={id} isNew={isNew === '1'} kicker="Combined!" fast again={again} />;
}
