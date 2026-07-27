import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { GlassPanel, MoonButton as Button, MysticText as Text } from '@/components/mystic';
import { useAppTheme } from '@/theme/useAppTheme';
import { formatFollowUpDate } from '../followUpDate';
import { followUpDueStateLabel, followUpOutcomeLabel } from '../followUpPresentation';
import { normalizeLanguage } from '@/i18n/languagePreference';
import type { ReadingFollowUpListItem } from '../followUpTypes';

export function FollowUpListCard({
  item,
  timezone,
  onOpen,
  onReading,
  onSnooze7,
  onSnooze30,
}: {
  item: ReadingFollowUpListItem;
  timezone: string;
  onOpen(): void;
  onReading(): void;
  onSnooze7?: () => void;
  onSnooze30?: () => void;
}) {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  return (
    <GlassPanel>
      <Text variant="eyebrow">{followUpDueStateLabel(item.dueState, language)}</Text>
      <Text variant="subtitle">{item.questionText}</Text>
      <Text variant="muted">
        {t('followUps.card.original', {
          date: formatFollowUpDate(item.readingAt, item.readingTimezone, language),
        })}
      </Text>
      <Text>
        {t('followUps.card.scheduled', {
          date: formatFollowUpDate(item.followUp.scheduledFor, timezone, language),
        })}
      </Text>
      {item.followUp.outcome ? (
        <Text>{followUpOutcomeLabel(item.followUp.outcome, language)}</Text>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        <Button
          label={
            item.followUp.status === 'completed'
              ? t('followUps.card.view')
              : t('followUps.card.complete')
          }
          onPress={onOpen}
        />
        <Button label={t('followUps.card.reading')} onPress={onReading} variant="secondary" />
        {onSnooze7 ? (
          <Button label={t('followUps.card.snooze7')} onPress={onSnooze7} variant="ghost" />
        ) : null}
        {onSnooze30 ? (
          <Button label={t('followUps.card.snooze30')} onPress={onSnooze30} variant="ghost" />
        ) : null}
      </View>
    </GlassPanel>
  );
}
