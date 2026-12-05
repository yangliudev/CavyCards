import { useLocalSearchParams } from 'expo-router';

import { DecorateScreen } from '@/features/herd/decorate-screen';

export default function DecorateRoute() {
  const { spot } = useLocalSearchParams<{ spot: string }>();
  return <DecorateScreen spot={Number(spot) || 0} />;
}
