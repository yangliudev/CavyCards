import { useLocalSearchParams } from 'expo-router';

import { BabyScreen } from '@/features/breeding/baby-screen';

export default function BabyRoute() {
  const { id, new: isNew } = useLocalSearchParams<{ id: string; new?: string }>();
  return <BabyScreen cardId={id} isNew={isNew === '1'} />;
}
