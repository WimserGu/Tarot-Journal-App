import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import {
  EmptyMysticState,
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import type { ReadingTimelineItem } from '@/features/readings/readingRepository';
import { useQuestionHistory } from '@/features/readings/useReadings';
import { reversalStateLabel } from '@/features/draw/reversalPresentation';
import { formatTopicDate } from '@/features/topics/topicPresentation';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage, type AppLanguage } from '@/i18n/languagePreference';
import { readingCopyCardName } from '@/features/draw/copyReadingPrompt';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function cardNames(
  cards: readonly { name_zh: string; name_en: string }[],
  language: AppLanguage,
  empty: string,
): string {
  return cards.length > 0
    ? cards.map((card) => readingCopyCardName(card, language)).join(' / ')
    : empty;
}

export default function QuestionHistoryScreen() {
  const router = useRouter();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const styles = useQuestionHistoryStyles();
  const params = useLocalSearchParams<{
    currentReadingId?: string | string[];
    questionTemplateId?: string | string[];
    topicId?: string | string[];
  }>();
  const topicId = firstRouteParam(params.topicId);
  const questionTemplateId = firstRouteParam(params.questionTemplateId);
  const currentReadingId = firstRouteParam(params.currentReadingId);
  const historyQuery = useMemo(
    () =>
      topicId && questionTemplateId
        ? {
            topic_id: topicId,
            question_template_id: questionTemplateId,
            current_reading_id: currentReadingId,
          }
        : null,
    [currentReadingId, questionTemplateId, topicId],
  );
  const history = useQuestionHistory(historyQuery);

  if (!topicId || !questionTemplateId) {
    return (
      <Screen maxWidth={900}>
        <View style={styles.state}>
          <Text variant="subtitle">{t('questionHistory.missingId')}</Text>
          <Button label={t('questionHistory.backTopics')} onPress={() => router.replace('/topics')} />
        </View>
      </Screen>
    );
  }

  const renderItem = ({ item }: { item: ReadingTimelineItem }) => (
    <Pressable
      accessibilityLabel={t('questionHistory.openAccessibility', {
        question: item.question_text,
      })}
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: '/readings/[readingId]', params: { readingId: item.reading.id } })
      }
      style={({ pressed }) => [styles.recordItem, pressed ? styles.pressed : null]}
    >
      <View style={styles.recordHeader}>
        <Text>{formatTopicDate(item.reading.reading_at, item.reading.reading_timezone, language)}</Text>
        <Text style={item.reading.status === 'draft' ? styles.draftLabel : styles.completedLabel}>
          {t(item.reading.status === 'draft' ? 'questionHistory.draft' : 'questionHistory.saved')}
        </Text>
      </View>
      <Text>{item.question_text}</Text>
      <Text variant="muted">
        {item.cards.length > 0
          ? item.cards
              .map(
                (card) =>
                  `${card.tarot_card
                    ? readingCopyCardName(card.tarot_card, language)
                    : t('questionHistory.noCard')} · ${reversalStateLabel(
                    card.orientation,
                    card.reversalVariant,
                    language,
                  )}`,
              )
              .join(' / ')
          : t('questionHistory.noCards')}
      </Text>
    </Pressable>
  );

  if (history.is_loading) {
    return (
      <Screen maxWidth={900}>
        <View style={styles.state}>
          <Text variant="muted">{t('questionHistory.loading')}</Text>
        </View>
      </Screen>
    );
  }

  if (history.error_message) {
    return (
      <Screen maxWidth={900}>
        <View style={styles.state}>
          <Text>{history.error_message}</Text>
          <Button label={t('questionHistory.retry')} onPress={() => void history.reload()} />
        </View>
      </Screen>
    );
  }

  if (!history.data) {
    return (
      <Screen maxWidth={900}>
        <View style={styles.state}>
          <Text variant="subtitle">{t('questionHistory.notFound')}</Text>
          <Button label={t('questionHistory.backTopic')} onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  const { comparison } = history.data;

  return (
    <Screen maxWidth={1040}>
      <FlatList
        contentContainerStyle={styles.content}
        data={history.data.records}
        keyExtractor={(item) => item.reading.id}
        ListEmptyComponent={
          <EmptyMysticState
            description={t('questionHistory.emptyDescription')}
            title={t('questionHistory.emptyTitle')}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerContent}>
            <MysticHeader
              eyebrow={t('questionHistory.title')}
              onBack={() => router.back()}
              subtitle={t('questionHistory.subtitle')}
              title={t('questionHistory.title')}
            />
            <View style={styles.summary}>
              <Text variant="subtitle">{history.data.question_template.question_text}</Text>
              <Text>{t('questionHistory.total', { count: history.data.total_reading_count })}</Text>
              <Text variant="muted">
                {t('questionHistory.earliest', {
                  date: history.data.earliest_reading_at
                    ? formatTopicDate(history.data.earliest_reading_at, 'Africa/Nairobi', language)
                    : t('questionHistory.none'),
                })}{' '}
                ·{' '}
                {t('questionHistory.latest', {
                  date: history.data.latest_reading_at
                    ? formatTopicDate(history.data.latest_reading_at, 'Africa/Nairobi', language)
                    : t('questionHistory.none'),
                })}
              </Text>
              <Text variant="muted">
                {t('questionHistory.mostFrequent', {
                  cards: cardNames(
                    history.data.most_frequent_cards.map((card) => card.tarot_card),
                    language,
                    t('questionHistory.none'),
                  ),
                })}
              </Text>
            </View>
            <View style={styles.comparison}>
              <Text variant="subtitle">{t('questionHistory.comparisonTitle')}</Text>
              {comparison ? (
                <>
                  <Text variant="muted">{t('questionHistory.comparisonDescription')}</Text>
                  <Text>{t('questionHistory.repeated', { cards: cardNames(comparison.repeated_cards, language, t('questionHistory.none')) })}</Text>
                  <Text>{t('questionHistory.new', { cards: cardNames(comparison.new_cards, language, t('questionHistory.none')) })}</Text>
                  <Text>{t('questionHistory.disappeared', { cards: cardNames(comparison.disappeared_cards, language, t('questionHistory.none')) })}</Text>
                  <Text>
                    {t('questionHistory.orientationChanges', {
                      changes: comparison.orientation_changes.length > 0
                      ? comparison.orientation_changes
                          .map(
                            (change) =>
                              `${readingCopyCardName(change.tarot_card, language)} ${reversalStateLabel(
                                change.previous_orientation,
                                null,
                                language,
                              )}→${reversalStateLabel(
                                change.current_orientation,
                                null,
                                language,
                              )}`,
                          )
                          .join(' / ')
                      : t('questionHistory.none'),
                    })}
                  </Text>
                </>
              ) : (
                <Text variant="muted">{t('questionHistory.insufficient')}</Text>
              )}
            </View>
            {history.data.records.length > 0 ? (
              <Text variant="subtitle">{t('questionHistory.records')}</Text>
            ) : null}
          </View>
        }
        renderItem={renderItem}
        style={styles.list}
      />
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    comparison: {
      backgroundColor: theme.colors.glassElevated,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: theme.borders.hairline,
      gap: theme.spacing.sm,
      padding: theme.spacing.lg,
    },
    completedLabel: { color: theme.colors.success, fontWeight: '700' },
    content: { flexGrow: 1, gap: theme.spacing.sm },
    draftLabel: { color: theme.colors.textMuted, fontWeight: '700' },
    headerContent: { gap: theme.spacing.lg, paddingBottom: theme.spacing.md },
    list: { flex: 1 },
    pressed: { opacity: theme.opacity.pressed },
    recordHeader: { flexDirection: 'row', gap: theme.spacing.sm, justifyContent: 'space-between' },
    recordItem: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: theme.borders.hairline,
      gap: theme.spacing.xs,
      padding: theme.spacing.lg,
    },
    state: { gap: theme.spacing.md, padding: theme.spacing.xl },
    summary: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: theme.borders.hairline,
      gap: theme.spacing.sm,
      padding: theme.spacing.lg,
    },
  });
}

function useQuestionHistoryStyles() {
  const { theme } = useAppTheme();
  return createStyles(theme);
}
