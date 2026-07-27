import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import {
  EmptyMysticState,
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen,
  MysticText as Text,
} from '@/components/mystic';
import { getCurrentTimeZone } from '@/features/topics/topicPresentation';
import { ReadingForm } from '@/features/readings/components/ReadingForm';
import { buildReadingFormValuesFromDetail } from '@/features/readings/readingFormState';
import { readingRepository } from '@/repositories/repositoryFactory';
import { toReadingCreateInput, type ReadingFormValues } from '@/features/readings/readingSchema';
import { createSubmissionGuard } from '@/features/readings/submissionGuard';
import { useReadingDetail, useReadingFormContext } from '@/features/readings/useReadings';
import { useUnsavedChangesGuard } from '@/features/readings/useUnsavedChangesGuard';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function confirmCompletedToDraft(copy: {
  cancel: string;
  confirm: string;
  message: string;
  title: string;
}): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(copy.title, copy.message, [
      { text: copy.cancel, style: 'cancel', onPress: () => resolve(false) },
      { text: copy.confirm, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}

export default function EditReadingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ readingId?: string | string[] }>();
  const readingId = firstRouteParam(params.readingId);
  const formContext = useReadingFormContext();
  const readingDetail = useReadingDetail(readingId);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const submissionGuard = useRef(createSubmissionGuard());
  const { allowNextNavigation } = useUnsavedChangesGuard(isDirty);
  const timeZone = getCurrentTimeZone();
  const initialValues = useMemo(() => {
    if (!formContext.data || !readingDetail.data) {
      return null;
    }

    return buildReadingFormValuesFromDetail(formContext.data, readingDetail.data);
  }, [formContext.data, readingDetail.data]);
  const isLoading = formContext.is_loading || readingDetail.is_loading;
  const errorMessage = formContext.error_message ?? readingDetail.error_message;

  const saveReading = async (values: ReadingFormValues, status: 'draft' | 'completed') => {
    if (!readingDetail.data || !readingId) {
      return;
    }

    if (readingDetail.data.reading.status === 'completed' && status === 'draft') {
      const confirmed = await confirmCompletedToDraft({
        cancel: t('common.cancel'),
        confirm: t('readingEdit.draftConfirm'),
        message: t('readingEdit.draftMessage'),
        title: t('readingEdit.draftTitle'),
      });

      if (!confirmed) {
        return;
      }
    }

    await submissionGuard.current.run(async () => {
      setIsSaving(true);
      setSaveError(null);

      try {
        await readingRepository.updateReading(
          readingId,
          toReadingCreateInput(values, status, timeZone),
        );
        allowNextNavigation();
        router.replace({ pathname: '/readings/[readingId]', params: { readingId } });
      } catch {
        setSaveError(t('readingEdit.error'));
      } finally {
        setIsSaving(false);
      }
    });
  };

  return (
    <MysticScreen scroll maxWidth={900}>
      <MysticHeader
        eyebrow={t('readingEdit.eyebrow')}
        title={t('readingEdit.title')}
        subtitle={t('readingEdit.subtitle')}
        onBack={() => router.back()}
      />

      {isLoading ? (
        <GlassPanel variant="subtle">
          <Text variant="muted">{t('readingEdit.loading')}</Text>
        </GlassPanel>
      ) : null}
      {!isLoading && errorMessage ? (
        <GlassPanel variant="elevated">
          <View>
            <Text>{errorMessage}</Text>
            <Button
              label={t('readingEdit.reload')}
              onPress={() => {
                void formContext.reload();
                void readingDetail.reload();
              }}
            />
            <Button label={t('readingEdit.backDetail')} onPress={() => router.back()} />
          </View>
        </GlassPanel>
      ) : null}
      {!isLoading && !errorMessage && !readingDetail.data ? (
        <EmptyMysticState
          title={t('readingEdit.missingTitle')}
          description={t('readingEdit.missingDescription')}
          actionLabel={t('readingEdit.backTopics')}
          onAction={() => router.replace('/topics')}
        />
      ) : null}
      {!isLoading && !errorMessage && formContext.data && initialValues ? (
        <ReadingForm
          context={formContext.data}
          initialValues={initialValues}
          isSaving={isSaving}
          onCreateTopic={() => router.push('/topics/new')}
          onDirtyChange={setIsDirty}
          onSave={saveReading}
          saveError={saveError}
        />
      ) : null}
    </MysticScreen>
  );
}
