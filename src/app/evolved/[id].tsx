import { useLocalSearchParams } from 'expo-router';

import { BabyScreen } from '@/features/breeding/baby-screen';
import { pigIn } from '@/game/card-set';
import { GAME_RULES } from '@/game/rules';

export default function EvolvedRoute() {
  const { id, new: isNew, from } = useLocalSearchParams<{ id: string; new?: string; from?: string }>();
  const before = from ? pigIn(GAME_RULES.set, from) : undefined;
  return <BabyScreen cardId={id} isNew={isNew === '1'} kicker={before ? `${before.name} evolved!` : 'Evolved!'} />;
}
