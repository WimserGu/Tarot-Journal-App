import { useLocalSearchParams } from 'expo-router';

import { DrawScreen } from '../../index';

export default function CustomSpreadDrawRoute() {
  const { spreadId } = useLocalSearchParams<{ spreadId: string }>();
  return <DrawScreen initialMode="custom" customSpreadId={spreadId} />;
}
