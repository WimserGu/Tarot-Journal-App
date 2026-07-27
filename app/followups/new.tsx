import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import {
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import {
  addFollowUpCalendarDays,
  customFollowUpDate,
  followUpDateInputValue,
} from '../../src/features/followups/followUpDate';
import { useReadingDetail } from '../../src/features/readings/useReadings';
import { followUpRepository } from '../../src/repositories/repositoryFactory';
import { useAppTheme } from '@/theme/useAppTheme';

type Choice = '7' | '30' | 'custom';
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function NewFollowUpScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const readingId = first(useLocalSearchParams<{ readingId?: string | string[] }>().readingId);
  const { data, is_loading: loading } = useReadingDetail(readingId);
  const [choice, setChoice] = useState<Choice>('7');
  const [customDate, setCustomDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading)
    return (
      <Screen>
        <Text accessibilityRole="progressbar">{t('followUps.new.loading')}</Text>
      </Screen>
    );
  if (!data)
    return (
      <Screen>
        <Text variant="subtitle">{t('followUps.new.missing')}</Text>
        <Button label={t('followUps.common.back')} onPress={() => router.back()} />
      </Screen>
    );

  const preview =
    choice === 'custom'
      ? null
      : addFollowUpCalendarDays(
          data.reading.reading_at,
          data.reading.reading_timezone,
          Number(choice) as 7 | 30,
        );

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const scheduledFor =
        choice === 'custom'
          ? customFollowUpDate(customDate, data.reading.reading_at, data.reading.reading_timezone)
          : preview!;
      const created = await followUpRepository.createFollowUp({
        readingId: data.reading.id,
        scheduledFor,
      });
      router.replace({ pathname: '/followups/[followUpId]', params: { followUpId: created.id } });
    } catch {
      setError(t('followUps.new.error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen maxWidth={720} scroll>
      <MysticHeader
        onBack={() => router.back()}
        subtitle={t('followUps.new.subtitle', { timezone: data.reading.reading_timezone })}
        title={t('followUps.new.title')}
      />
      <GlassPanel variant="elevated">
        <Text variant="sectionTitle">{data.question_text}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          <Button
            label={t('followUps.new.after7')}
            onPress={() => setChoice('7')}
            variant={choice === '7' ? 'primary' : 'secondary'}
          />
          <Button
            label={t('followUps.new.after30')}
            onPress={() => setChoice('30')}
            variant={choice === '30' ? 'primary' : 'secondary'}
          />
          <Button
            label={t('followUps.new.custom')}
            onPress={() => setChoice('custom')}
            variant={choice === 'custom' ? 'primary' : 'secondary'}
          />
        </View>
        {choice === 'custom' ? (
          <View style={{ gap: theme.spacing.xs }}>
            <Text nativeID="custom-date-label">{t('followUps.new.date')}</Text>
            <TextInput
              accessibilityLabelledBy="custom-date-label"
              autoCapitalize="none"
              placeholder="2026-08-01"
              placeholderTextColor={theme.colors.textMuted}
              style={{
                backgroundColor: theme.colors.glassSubtle,
                borderColor: theme.colors.glassBorder,
                borderRadius: theme.radii.md,
                borderWidth: theme.borders.hairline,
                color: theme.colors.textPrimary,
                minHeight: 48,
                paddingHorizontal: theme.spacing.md,
              }}
              value={customDate}
              onChangeText={setCustomDate}
            />
          </View>
        ) : (
          <Text>
            {t('followUps.new.planned', {
              date: followUpDateInputValue(preview!, data.reading.reading_timezone),
            })}
          </Text>
        )}
        <Text variant="muted">{t('followUps.new.description')}</Text>
        {error ? (
          <Text accessibilityLiveRegion="polite" style={{ color: theme.colors.danger }}>
            {error}
          </Text>
        ) : null}
        <Button label={t('followUps.new.save')} loading={submitting} onPress={() => void submit()} />
        <Button
          label={t('followUps.common.cancel')}
          disabled={submitting}
          onPress={() => router.back()}
          variant="ghost"
        />
      </GlassPanel>
    </Screen>
  );
}
