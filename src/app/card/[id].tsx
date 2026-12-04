import { useLocalSearchParams } from 'expo-router';

import { CardDetailScreen } from '@/features/binder/card-detail-screen';

export default function CardRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CardDetailScreen cardId={id} />;
}
