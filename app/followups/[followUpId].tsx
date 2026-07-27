import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';
import {
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import {
  addFollowUpCalendarDays,
  formatFollowUpDate,
} from '../../src/features/followups/followUpDate';
import { followUpOutcomeLabel } from '../../src/features/followups/followUpPresentation';
import { reversalStateLabel } from '../../src/features/draw/reversalPresentation';
import { readingCopyCardName } from '../../src/features/draw/copyReadingPrompt';
import { useFollowUpDetail } from '../../src/features/followups/useFollowUps';
import { followUpRepository } from '../../src/repositories/repositoryFactory';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function FollowUpDetailScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const id = first(useLocalSearchParams<{ followUpId?: string | string[] }>().followUpId);
  const { data, loading, error, reload } = useFollowUpDetail(id);
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  if (loading)
    return (
      <Screen>
        <Text accessibilityRole="progressbar">{t('followUps.detail.loading')}</Text>
      </Screen>
    );
  if (error)
    return (
      <Screen>
        <Text>{error}</Text>
        <Button label={t('followUps.detail.retry')} onPress={() => void reload()} />
      </Screen>
    );
  if (!data)
    return (
      <Screen>
        <Text variant="subtitle">{t('followUps.detail.missing')}</Text>
        <Button label={t('followUps.detail.backList')} onPress={() => router.replace('/followups')} />
      </Screen>
    );

  const remove = async () => {
    setActing(true);
    setActionError(null);
    try {
      await followUpRepository.deleteFollowUp(data.followUp.id);
      router.replace('/followups');
    } catch {
      setActionError(t('followUps.detail.deleteError'));
    } finally {
      setActing(false);
    }
  };
  const snooze = async (days: 7 | 30) => {
    setActing(true);
    setActionError(null);
    try {
      await followUpRepository.snoozeFollowUp(
        data.followUp.id,
        addFollowUpCalendarDays(new Date().toISOString(), timezone, days),
      );
    } catch {
      setActionError(t('followUps.detail.snoozeError'));
    } finally {
      setActing(false);
    }
  };
  const confirmDelete = () =>
    Alert.alert(t('followUps.detail.deleteTitle'), t('followUps.detail.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('followUps.detail.delete'), style: 'destructive', onPress: () => void remove() },
    ]);

  return (
    <Screen maxWidth={840} scroll>
      <MysticHeader
        onBack={() => router.back()}
        subtitle={t('followUps.detail.subtitle')}
        title={t('followUps.detail.title')}
      />
      <GlassPanel>
        <Text variant="subtitle">{t('followUps.detail.original')}</Text>
        <Text>{data.reading.question_text}</Text>
        <Text variant="muted">
          {formatFollowUpDate(
            data.reading.reading.reading_at,
            data.reading.reading.reading_timezone,
            language,
          )}
        </Text>
        {data.reading.cards.map(({ reading_card: card, tarot_card: tarot }) => (
          <Text key={card.id}>
            {card.position_order}.{' '}
            {tarot ? readingCopyCardName(tarot, language) : t('followUps.detail.noCard')} ·{' '}
            {reversalStateLabel(card.orientation, card.reversalVariant, language)}
          </Text>
        ))}
        <Text>
          {t('followUps.detail.overall', {
            value: data.reading.reading.interpretation ?? t('followUps.detail.notProvided'),
          })}
        </Text>
        <Text>
          {t('followUps.detail.feedback', {
            value: data.reading.reading.reality_feedback ?? t('followUps.detail.notProvided'),
          })}
        </Text>
      </GlassPanel>
      <GlassPanel variant="elevated">
        <Text variant="subtitle">{t('followUps.detail.later')}</Text>
        <Text>
          {t('followUps.detail.scheduled', {
            date: formatFollowUpDate(data.followUp.scheduledFor, timezone, language),
          })}
        </Text>
        {data.followUp.reviewedAt ? (
          <Text>
            {t('followUps.detail.reviewed', {
              date: formatFollowUpDate(data.followUp.reviewedAt, timezone, language),
            })}
          </Text>
        ) : null}
        <Text>
          {data.followUp.outcome
            ? followUpOutcomeLabel(data.followUp.outcome, language)
            : t('followUps.detail.pending')}
        </Text>
        <Text>{data.followUp.reflection ?? t('followUps.detail.emptyReflection')}</Text>
      </GlassPanel>
      {data.followUp.status === 'scheduled' ? (
        <>
          <Button
            label={t('followUps.detail.complete')}
            disabled={acting}
            onPress={() =>
              router.push({
                pathname: '/followups/complete',
                params: { followUpId: data.followUp.id },
              })
            }
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
            <Button label={t('followUps.card.snooze7')} disabled={acting} onPress={() => void snooze(7)} />
            <Button label={t('followUps.card.snooze30')} disabled={acting} onPress={() => void snooze(30)} />
            <Button
              label={t('followUps.detail.custom')}
              disabled={acting}
              onPress={() =>
                router.push({
                  pathname: '/followups/edit',
                  params: { followUpId: data.followUp.id },
                })
              }
            />
          </View>
        </>
      ) : (
        <Button
          label={t('followUps.detail.edit')}
          disabled={acting}
          onPress={() =>
            router.push({ pathname: '/followups/edit', params: { followUpId: data.followUp.id } })
          }
        />
      )}
      <Button
        label={t('followUps.detail.reading')}
        onPress={() =>
          router.push({
            pathname: '/readings/[readingId]',
            params: { readingId: data.followUp.readingId },
          })
        }
      />
      <Button label={t('followUps.detail.delete')} disabled={acting} onPress={confirmDelete} variant="destructive" />
      {actionError ? (
        <Text accessibilityLiveRegion="polite" style={{ color: theme.colors.danger }}>
          {actionError}
        </Text>
      ) : null}
    </Screen>
  );
}
