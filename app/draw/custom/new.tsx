import { useRouter } from 'expo-router';

import { CustomSpreadWizard } from '@/features/customSpreads/components/CustomSpreadWizard';

export default function NewCustomSpreadRoute() {
  const router = useRouter();
  return <CustomSpreadWizard onCancel={() => router.back()}
    onSaved={() => router.replace({ pathname: '/draw/custom', params: { notice: 'saved' } })} />;
}
