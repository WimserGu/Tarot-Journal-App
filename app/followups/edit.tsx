import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import type { FollowUpOutcome } from '../../src/domain/types';
import { RECORD_TEXT_MAX_LENGTH } from '../../src/domain/recordText';
import {
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import {
  customFollowUpDate,
  followUpDateInputValue,
} from '../../src/features/followups/followUpDate';
import {
  followUpOutcomeLabel,
  outcomeLabels,
} from '../../src/features/followups/followUpPresentation';
import { useFollowUpDetail } from '../../src/features/followups/useFollowUps';
import { followUpRepository } from '../../src/repositories/repositoryFactory';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const outcomes = Object.keys(outcomeLabels) as FollowUpOutcome[];

export default function EditFollowUpScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const id = first(useLocalSearchParams<{ followUpId?: string | string[] }>().followUpId);
  const { data, loading } = useFollowUpDetail(id);
  const [date, setDate] = useState('');
  const [outcome, setOutcome] = useState<FollowUpOutcome | null>(null);
  const [reflection, setReflection] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!data) return;
    setDate(
      followUpDateInputValue(data.followUp.scheduledFor, data.reading.reading.reading_timezone),
    );
    setOutcome(data.followUp.outcome);
    setReflection(data.followUp.reflection ?? '');
  }, [data]);
  if (loading)
    return (
      <Screen>
        <Text accessibilityRole="progressbar">{t('followUps.common.loading')}</Text>
      </Screen>
    );
  if (!data)
    return (
      <Screen>
        <Text>{t('followUps.common.notFound')}</Text>
        <Button label={t('followUps.common.back')} onPress={() => router.back()} />
      </Screen>
    );
  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      if (data.followUp.status === 'scheduled') {
        await followUpRepository.updateFollowUp(data.followUp.id, {
          scheduledFor: customFollowUpDate(
            date,
            data.reading.reading.reading_at,
            data.reading.reading.reading_timezone,
          ),
        });
      } else {
        if (!outcome) {
          setError(t('followUps.common.outcomeRequired'));
          return;
        }
        await followUpRepository.updateFollowUp(data.followUp.id, { outcome, reflection });
      }
      router.replace({
        pathname: '/followups/[followUpId]',
        params: { followUpId: data.followUp.id },
      });
    } catch {
      setError(t('followUps.common.saveError'));
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Screen maxWidth={720} scroll>
      <MysticHeader onBack={() => router.back()} title={t('followUps.edit.title')} />
      <GlassPanel variant="elevated">
        {data.followUp.status === 'scheduled' ? (
          <>
            <Text nativeID="edit-date-label">{t('followUps.edit.date')}</Text>
            <TextInput
              accessibilityLabelledBy="edit-date-label"
              style={{
                backgroundColor: theme.colors.glassSubtle,
                borderColor: theme.colors.glassBorder,
                borderRadius: theme.radii.md,
                borderWidth: theme.borders.hairline,
                color: theme.colors.textPrimary,
                minHeight: 48,
                padding: theme.spacing.md,
              }}
              value={date}
              onChangeText={setDate}
            />
            <Text variant="muted">{t('followUps.edit.dateDescription')}</Text>
          </>
        ) : (
          <>
            <View style={{ gap: theme.spacing.sm }}>
              {outcomes.map((value) => (
                <Button
                  key={value}
                  label={followUpOutcomeLabel(value, language)}
                  onPress={() => setOutcome(value)}
                  variant={outcome === value ? 'primary' : 'secondary'}
                />
              ))}
            </View>
            <Text nativeID="edit-reflection-label">{t('followUps.common.reflection')}</Text>
            <TextInput
              accessibilityLabelledBy="edit-reflection-label"
              multiline
              maxLength={RECORD_TEXT_MAX_LENGTH}
              style={{
                backgroundColor: theme.colors.glassSubtle,
                borderColor: theme.colors.glassBorder,
                borderRadius: theme.radii.md,
                borderWidth: theme.borders.hairline,
                color: theme.colors.textPrimary,
                minHeight: 144,
                padding: theme.spacing.md,
              }}
              textAlignVertical="top"
              value={reflection}
              onChangeText={setReflection}
            />
          </>
        )}
        {error ? (
          <Text accessibilityLiveRegion="polite" style={{ color: theme.colors.danger }}>
            {error}
          </Text>
        ) : null}
        <Button label={t('followUps.edit.save')} loading={submitting} onPress={() => void submit()} />
        <Button label={t('followUps.common.cancel')} disabled={submitting} onPress={() => router.back()} variant="ghost" />
      </GlassPanel>
    </Screen>
  );
}
