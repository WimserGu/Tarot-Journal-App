import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GlassPanel, MoonButton, MysticText } from '@/components/mystic';
import { formatHomeDate, type TodayQuestionSummary } from '@/features/home/homeData';
import { reversalStateLabel } from '@/features/draw/reversalPresentation';
import { questionDrawModeLabel } from '@/features/questions/questionDrawMode';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';
import { readingCopyCardName } from '@/features/draw/copyReadingPrompt';

type TodayQuestionCardProps = {
  compact?: boolean;
  question: TodayQuestionSummary;
  timeZone: string;
  onEdit: () => void;
  onStart: () => void;
};

export function TodayQuestionCard({
  compact = false,
  question,
  timeZone,
  onEdit,
  onStart,
}: TodayQuestionCardProps) {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const lastRecordLabel = question.last_reading_at
    ? formatHomeDate(question.last_reading_at, timeZone, language)
    : t('home.todayQuestions.noHistory');
  const lastCardLabel =
    question.last_cards.length > 0
      ? question.last_cards
          .map(
            (card) =>
              `${readingCopyCardName(card, language)} · ${reversalStateLabel(
                card.orientation,
                card.reversalVariant,
                language,
              )}`,
          )
          .join(' / ')
      : question.last_reading_at
        ? t('home.todayQuestions.noValidCards')
        : t('home.todayQuestions.noHistoricalCards');

  return (
    <GlassPanel
      padding={compact ? theme.spacing.md : undefined}
      style={compact ? { gap: theme.spacing.sm } : undefined}
      variant="subtle"
    >
      <View
        style={{
          alignItems: 'center',
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: theme.spacing.sm,
          justifyContent: 'space-between',
        }}
      >
        <MysticText variant="caption">
          {question.topic.title} · {questionDrawModeLabel(
            question.question_template.draw_mode,
            language,
          )}
        </MysticText>
        <View
          accessibilityLabel={t(
            question.is_completed_today
              ? 'home.todayQuestions.completed'
              : 'home.todayQuestions.pending',
          )}
          style={{
            backgroundColor: question.is_completed_today
              ? 'rgba(184, 224, 206, 0.14)'
              : 'rgba(181, 167, 234, 0.14)',
            borderRadius: theme.radii.pill,
            paddingHorizontal: theme.spacing.sm,
            paddingVertical: theme.spacing.xs,
          }}
        >
          <MysticText
            style={{
              color: question.is_completed_today ? theme.status.completed : theme.status.pending,
              fontWeight: '700',
            }}
            variant="caption"
          >
            {t(
              question.is_completed_today
                ? 'home.todayQuestions.completed'
                : 'home.todayQuestions.pending',
            )}
          </MysticText>
        </View>
      </View>

      <MysticText variant="cardTitle">{question.question_template.question_text}</MysticText>

      {compact ? (
        <View style={{ gap: theme.spacing.xs }}>
          <MysticText variant="caption">
            {t('home.todayQuestions.lastRecordCompact', { date: lastRecordLabel })}
          </MysticText>
          <MysticText numberOfLines={2}>{lastCardLabel}</MysticText>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}>
          <View style={{ flexBasis: 140, flexGrow: 1, gap: theme.spacing.xs }}>
            <MysticText variant="caption">{t('home.todayQuestions.lastRecord')}</MysticText>
            <MysticText>{lastRecordLabel}</MysticText>
          </View>
          <View style={{ flexBasis: 190, flexGrow: 2, gap: theme.spacing.xs }}>
            <MysticText variant="caption">{t('home.todayQuestions.lastCards')}</MysticText>
            <MysticText>{lastCardLabel}</MysticText>
          </View>
        </View>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        <MoonButton label={t('home.todayQuestions.start')} onPress={onStart} />
        <MoonButton label={t('home.todayQuestions.edit')} onPress={onEdit} variant="ghost" />
      </View>
    </GlassPanel>
  );
}
