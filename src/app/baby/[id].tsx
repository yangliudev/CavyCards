import { useLocalSearchParams } from 'expo-router';

import { BabyScreen } from '@/features/breeding/baby-screen';
import { feel } from '@/features/feel/haptics';
import { breedsLeft } from '@/game/breeding';
import { useGameStore } from '@/game/store';

export default function BabyRoute() {
  const { id, new: isNew, a, b } = useLocalSearchParams<{ id: string; new?: string; a?: string; b?: string }>();
  const left = useGameStore((s) => (a && b ? breedsLeft(s.collection, a, b) : 0));
  const again =
    a && b
      ? {
          label: 'Breed again',
          left,
          run: () => {
            const baby = useGameStore.getState().breed([a, b]);
            if (!baby) return null;
            feel('success');
            return { cardId: baby.card.id, isNew: baby.isNew };
          },
        }
      : undefined;
  return <BabyScreen cardId={id} isNew={isNew === '1'} fast again={again} />;
}
