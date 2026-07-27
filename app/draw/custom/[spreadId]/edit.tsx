import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MysticHeader, MysticScreen, MysticText } from '@/components/mystic';
import { CustomSpreadWizard } from '@/features/customSpreads/components/CustomSpreadWizard';
import type { CustomSpread } from '@/features/customSpreads/customSpreadTypes';
import { customSpreadRepository } from '@/repositories/repositoryFactory';
import { useAppTheme } from '@/theme/useAppTheme';

export default function EditCustomSpreadRoute() {
  const { spreadId } = useLocalSearchParams<{ spreadId: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const [spread, setSpread] = useState<CustomSpread | null | undefined>(undefined);
  useEffect(() => {
    void customSpreadRepository
      .get(spreadId)
      .then(setSpread)
      .catch(() => setSpread(null));
  }, [spreadId]);
  if (spread === undefined) {
    return (
      <MysticScreen>
        <ActivityIndicator color={theme.colors.moonlight} />
      </MysticScreen>
    );
  }
  if (!spread) {
    return (
      <MysticScreen>
        <MysticHeader title={t('draw.customList.title')} onBack={() => router.back()} />
        <MysticText>{t('draw.customList.editMissing')}</MysticText>
      </MysticScreen>
    );
  }
  return (
    <CustomSpreadWizard
      spread={spread}
      onCancel={() => router.back()}
      onSaved={() => router.replace({ pathname: '/draw/custom', params: { notice: 'updated' } })}
    />
  );
}
