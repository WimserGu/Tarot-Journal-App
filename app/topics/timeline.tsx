import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MoonButton as Button, MysticText as Text } from '@/components/mystic';
import {
  SelectionModal,
  type SelectionOption,
} from '@/features/readings/components/SelectionModal';
import type { TopicTimelineFilters } from '@/features/readings/readingRepository';
import { useReadingFormContext, useTopicTimeline } from '@/features/readings/useReadings';
import { IconButton } from '@/features/topics/components/IconButton';
import { reversalStateLabel } from '@/features/draw/reversalPresentation';
import { readingCopyCardName } from '@/features/draw/copyReadingPrompt';
import { formatTopicDate } from '@/features/topics/topicPresentation';
import { normalizeLanguage } from '@/i18n/languagePreference';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

type TimelineFilterState = Omit<TopicTimelineFilters, 'topic_id'>;

const emptyFilters: TimelineFilterState = {};

function hasFilters(filters: TimelineFilterState): boolean {
  return Object.values(filters).some((value) => value !== undefined && value !== '');
}

export default function TopicTimelineScreen() {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useRouter();
  const params = useLocalSearchParams<{ topicId?: string | string[] }>();
  const topicId = firstRouteParam(params.topicId);
  const [filters, setFilters] = useState<TimelineFilterState>(emptyFilters);
  const [isQuestionPickerVisible, setQuestionPickerVisible] = useState(false);
  const timelineFilters = useMemo<TopicTimelineFilters | null>(
    () => (topicId ? { ...filters, topic_id: topicId } : null),
    [filters, topicId],
  );
  const timeline = useTopicTimeline(timelineFilters);
  const formContext = useReadingFormContext();
  const topicQuestions = (formContext.data?.question_templates ?? []).filter(
    (question) => question.topic_id === topicId,
  );
  const questionOptions: SelectionOption[] = topicQuestions.map((question) => ({
    id: question.id,
    label: question.question_text,
  }));
  const selectedQuestion = topicQuestions.find(
    (question) => question.id === filters.question_template_id,
  );
  const activeFilters = hasFilters(filters);

  if (!topicId) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.state}>
          <Text variant="subtitle">{t('topics.timeline.missingId')}</Text>
          <Button label={t('topics.timeline.backTopics')} onPress={() => router.replace('/topics')} />
        </View>
      </SafeAreaView>
    );
  }

  const renderItem = ({ item }: { item: (typeof timeline.data)[number] }) => (
    <Pressable
      accessibilityLabel={t('topics.timeline.openAccessibility', {
        question: item.question_text,
      })}
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: '/readings/[readingId]', params: { readingId: item.reading.id } })
      }
      style={({ pressed }) => [styles.timelineItem, pressed ? styles.pressed : null]}
    >
      <View style={styles.itemHeader}>
        <Text>
          {formatTopicDate(item.reading.reading_at, item.reading.reading_timezone, language)}
        </Text>
        <View style={styles.itemBadges}>
          <Text style={item.reading.status === 'draft' ? styles.draftBadge : styles.completedBadge}>
            {item.reading.status === 'draft'
              ? t('topics.timeline.draft')
              : t('topics.timeline.saved')}
          </Text>
          {item.reading.is_favorite ? (
            <Text style={styles.favoriteBadge}>{t('topics.timeline.favorite')}</Text>
          ) : null}
        </View>
      </View>
      <Text>{item.question_text}</Text>
      <Text variant="muted">
        {item.cards.length > 0
          ? item.cards
              .map((card) => {
                const position = card.position_name ? `${card.position_name}: ` : '';
                const cardName = card.tarot_card
                  ? readingCopyCardName(card.tarot_card, language)
                  : t('topics.timeline.noCard');
                return `${position}${cardName} · ${reversalStateLabel(
                  card.orientation,
                  card.reversalVariant,
                  language,
                )}`;
              })
              .join(' / ')
          : t('topics.timeline.noCards')}
      </Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <FlatList
        contentContainerStyle={styles.content}
        data={timeline.data}
        keyExtractor={(item) => item.reading.id}
        ListEmptyComponent={
          timeline.is_loading ? (
            <Text variant="muted">{t('topics.timeline.loading')}</Text>
          ) : timeline.error_message ? (
            <View style={styles.state}>
              <Text>{timeline.error_message}</Text>
              <Button label={t('topics.timeline.retry')} onPress={() => void timeline.reload()} />
            </View>
          ) : (
            <View style={styles.state}>
              <Text variant="subtitle">
                {activeFilters
                  ? t('topics.timeline.emptyFiltered')
                  : t('topics.timeline.empty')}
              </Text>
              <Text variant="muted">
                {activeFilters
                  ? t('topics.timeline.emptyFilteredDescription')
                  : t('topics.timeline.emptyDescription')}
              </Text>
              {activeFilters ? (
                <Button label={t('topics.timeline.clearAll')} onPress={() => setFilters(emptyFilters)} />
              ) : null}
            </View>
          )
        }
        ListHeaderComponent={
          <View style={styles.headerContent}>
            <View style={styles.topBar}>
              <IconButton
                accessibilityLabel={t('topics.timeline.backDetail')}
                icon="arrow-back"
                onPress={() => router.back()}
              />
              <Text variant="title">{t('topics.timeline.title')}</Text>
              <View style={styles.topBarSpacer} />
            </View>
            <View style={styles.filterSection}>
              <View style={styles.filterHeader}>
                <Text variant="subtitle">{t('topics.timeline.filters')}</Text>
                {activeFilters ? (
                  <Pressable
                    accessibilityLabel={t('topics.timeline.clearAll')}
                    accessibilityRole="button"
                    onPress={() => setFilters(emptyFilters)}
                    style={({ pressed }) => [styles.clearButton, pressed ? styles.pressed : null]}
                  >
                    <Text style={styles.clearButtonLabel}>{t('topics.timeline.clear')}</Text>
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                accessibilityLabel={t('topics.timeline.questionFilter')}
                accessibilityRole="button"
                onPress={() => setQuestionPickerVisible(true)}
                style={({ pressed }) => [styles.selector, pressed ? styles.pressed : null]}
              >
                <Text>{selectedQuestion?.question_text ?? t('topics.timeline.allQuestions')}</Text>
              </Pressable>
              <TextInput
                accessibilityLabel={t('topics.timeline.cardFilter')}
                onChangeText={(cardQuery) =>
                  setFilters((current) => ({ ...current, card_query: cardQuery }))
                }
                placeholder={t('topics.timeline.cardPlaceholder')}
                placeholderTextColor={theme.colors.textMuted}
                style={styles.input}
                value={filters.card_query ?? ''}
              />
              <View style={styles.dateRow}>
                <TextInput
                  accessibilityLabel={t('topics.timeline.startDate')}
                  keyboardType="numbers-and-punctuation"
                  onChangeText={(dateFrom) =>
                    setFilters((current) => ({ ...current, date_from: dateFrom }))
                  }
                  placeholder={t('topics.timeline.startDatePlaceholder')}
                  placeholderTextColor={theme.colors.textMuted}
                  style={[styles.input, styles.dateInput]}
                  value={filters.date_from ?? ''}
                />
                <TextInput
                  accessibilityLabel={t('topics.timeline.endDate')}
                  keyboardType="numbers-and-punctuation"
                  onChangeText={(dateTo) =>
                    setFilters((current) => ({ ...current, date_to: dateTo }))
                  }
                  placeholder={t('topics.timeline.endDatePlaceholder')}
                  placeholderTextColor={theme.colors.textMuted}
                  style={[styles.input, styles.dateInput]}
                  value={filters.date_to ?? ''}
                />
              </View>
              <View style={styles.filterRow}>
                {(['all', 'upright', 'reversed'] as const).map((orientation) => {
                  const selected =
                    orientation === 'all'
                      ? filters.orientation === undefined
                      : filters.orientation === orientation;
                  const label =
                    orientation === 'all'
                      ? t('topics.timeline.allOrientations')
                      : reversalStateLabel(orientation, null, language);

                  return (
                    <Pressable
                      accessibilityLabel={t('topics.timeline.orientationFilter', {
                        orientation: label,
                      })}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={orientation}
                      onPress={() =>
                        setFilters((current) => ({
                          ...current,
                          orientation: orientation === 'all' ? undefined : orientation,
                        }))
                      }
                      style={({ pressed }) => [
                        styles.filterChip,
                        selected ? styles.filterChipSelected : null,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <Text style={selected ? styles.filterChipSelectedText : undefined}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  accessibilityLabel={t('topics.timeline.favoritesOnlyAccessibility')}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filters.is_favorite === true }}
                  onPress={() =>
                    setFilters((current) => ({
                      ...current,
                      is_favorite: current.is_favorite ? undefined : true,
                    }))
                  }
                  style={({ pressed }) => [
                    styles.filterChip,
                    filters.is_favorite ? styles.filterChipSelected : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={filters.is_favorite ? styles.filterChipSelectedText : undefined}>
                    {t('topics.timeline.favoritesOnly')}
                  </Text>
                </Pressable>
              </View>
            </View>
            {!timeline.is_loading && timeline.data.length > 0 ? (
              <Text variant="muted">
                {t('topics.timeline.summary', { count: timeline.data.length })}
              </Text>
            ) : null}
          </View>
        }
        renderItem={renderItem}
      />
      <SelectionModal
        emptyMessage={t('topics.timeline.questionPickerEmpty')}
        onClose={() => setQuestionPickerVisible(false)}
        onSelect={(questionTemplateId) => {
          setFilters((current) => ({ ...current, question_template_id: questionTemplateId }));
          setQuestionPickerVisible(false);
        }}
        options={questionOptions}
        title={t('topics.timeline.questionPickerTitle')}
        visible={isQuestionPickerVisible}
      />
    </SafeAreaView>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    clearButton: { minHeight: 36, justifyContent: 'center', paddingHorizontal: theme.spacing.xs },
    clearButtonLabel: { color: theme.colors.primarySoft, fontWeight: '700' },
    completedBadge: { color: theme.colors.success, fontWeight: '700' },
    content: { flexGrow: 1, gap: theme.spacing.sm, padding: theme.spacing.lg },
    dateInput: { flex: 1, minWidth: 150 },
    dateRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    draftBadge: { color: theme.colors.textMuted, fontWeight: '700' },
    favoriteBadge: { color: theme.colors.primarySoft, fontWeight: '700' },
    filterChip: {
      alignItems: 'center',
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 40,
      paddingHorizontal: theme.spacing.sm,
    },
    filterChipSelected: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primarySoft,
    },
    filterChipSelectedText: { color: theme.colors.textPrimary, fontWeight: '700' },
    filterHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
    filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs },
    filterSection: { gap: theme.spacing.sm },
    headerContent: { gap: theme.spacing.lg, paddingBottom: theme.spacing.md },
    input: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      color: theme.colors.textPrimary,
      fontSize: theme.typography.body,
      minHeight: 48,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    itemBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    itemHeader: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      justifyContent: 'space-between',
    },
    pressed: { opacity: theme.opacity.pressed },
    safeArea: { backgroundColor: theme.colors.backgroundDeep, flex: 1 },
    selector: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 48,
      paddingHorizontal: theme.spacing.md,
    },
    state: { gap: theme.spacing.md, paddingVertical: theme.spacing.xl },
    timelineItem: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: 1,
      gap: theme.spacing.xs,
      padding: theme.spacing.lg,
    },
    topBar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
    topBarSpacer: { width: 44 },
  });
}
