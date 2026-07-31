import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MysticHeader, MysticScreen, MysticText as Text } from '@/components/mystic';
import { StatBar } from '@/features/statistics/components/StatBar';
import { ReadingTraceLinks } from '@/features/statistics/components/ReadingTraceLinks';
import { readingDetailRoute } from '@/features/statistics/statisticsPageModel';
import { calculateStatistics } from '@/features/statistics/statisticsService';
import { reversalStateLabel } from '@/features/draw/reversalPresentation';
import { readingCopyCardName } from '@/features/draw/copyReadingPrompt';
import { InsightsDatePickerModal } from '@/features/statistics/components/InsightsDatePickerModal';
import {
  applyInsightsDatePreset,
  filterInsightCardChoices,
  insightsFilterSummary,
  INSIGHTS_VIEWS,
  type InsightsDatePreset,
  type InsightsView,
} from '@/features/statistics/insightsFilterModel';
import {
  defaultStatisticsFilter,
  type StatisticsFilter,
} from '@/features/statistics/statisticsTypes';
import { useStatisticsData } from '@/features/statistics/useStatistics';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage, type AppLanguage } from '@/i18n/languagePreference';

type CardDirectionFilter = 'all' | 'upright' | 'reversed' | 'left' | 'right';
type DatePickerField = 'from' | 'to';

function matchesCardDirection(
  orientation: 'upright' | 'reversed',
  reversalVariant: 'left' | 'right' | null,
  filter: CardDirectionFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'upright') return orientation === 'upright';
  if (filter === 'left' || filter === 'right') return reversalVariant === filter;
  return orientation === 'reversed' && reversalVariant === null;
}

function formatOccurrenceDate(value: string, timeZone: string, language: AppLanguage): string {
  return new Intl.DateTimeFormat(language, {
    timeZone,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(value));
}

function useInsightsStyles() {
  const { theme } = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return { styles, theme };
}

export default function InsightsScreen() {
  const { styles, theme } = useInsightsStyles();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const router = useRouter();
  const { readings, topics, loading, error } = useStatisticsData();
  const [filter, setFilter] = useState<StatisticsFilter>(defaultStatisticsFilter);
  const [activeView, setActiveView] = useState<InsightsView>('overview');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [datePreset, setDatePreset] = useState<InsightsDatePreset>('all');
  const [datePickerField, setDatePickerField] = useState<DatePickerField | null>(null);
  const [showAllStreaks, setShowAllStreaks] = useState(false);
  const [cardQuery, setCardQuery] = useState('');
  const [showCardResults, setShowCardResults] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);
  const [cardDirection, setCardDirection] = useState<CardDirectionFilter>('all');
  const [interpretedOnly, setInterpretedOnly] = useState(false);
  const [showAllInterpretations, setShowAllInterpretations] = useState(false);
  const [now] = useState(() => Date.now());
  const result = useMemo(() => calculateStatistics(readings, filter, now), [readings, filter, now]);
  const questionTagOptions = useMemo(
    () =>
      calculateStatistics(readings, { ...filter, questionTagIds: undefined }, now)
        .questionTagStatistics,
    [filter, now, readings],
  );
  const cardChoices = useMemo(() => {
    return filterInsightCardChoices(result.cardStatistics, cardQuery);
  }, [cardQuery, result.cardStatistics]);
  const selectedCard = result.cardStatistics.find((card) => card.tarotCard.id === selectedCardId);
  const selectedOccurrences = (selectedCard?.occurrences ?? []).filter(
    (occurrence) =>
      matchesCardDirection(occurrence.orientation, occurrence.reversalVariant, cardDirection) &&
      (!interpretedOnly || occurrence.interpretation !== null),
  );
  const visibleOccurrences = showAllInterpretations
    ? selectedOccurrences
    : selectedOccurrences.slice(0, 5);
  const selectedTopicTitle = topics.find(({ topic }) => topic.id === filter.topicId)?.topic.title;
  const selectedQuestionTagLabels = (filter.questionTagIds ?? []).flatMap((tagId) => {
    const option = questionTagOptions.find((tag) => tag.questionTagId === tagId);
    return option ? [option.label] : [];
  });
  const filterSummary = insightsFilterSummary(
    filter,
    selectedTopicTitle,
    selectedQuestionTagLabels,
    language,
  );
  const open = (id: string) => router.push(readingDetailRoute(id));
  const first = (ids: string[]) => (ids[0] ? () => open(ids[0]!) : undefined);
  const selectDatePreset = (preset: InsightsDatePreset) => {
    setDatePreset(preset);
    setFilter((current) => applyInsightsDatePreset(current, preset, new Date(now)));
  };
  const selectCard = (cardId: number) => {
    const card = result.cardStatistics.find((item) => item.tarotCard.id === cardId);
    setSelectedCardId(cardId);
    setCardQuery(card ? readingCopyCardName(card.tarotCard, language) : '');
    setShowCardResults(false);
    setCardDirection('all');
    setInterpretedOnly(false);
    setShowAllInterpretations(false);
  };
  const toggleQuestionTag = (tagId: string | null) => {
    setFilter((current) => {
      const selected = current.questionTagIds ?? [];
      return {
        ...current,
        questionTagIds: selected.includes(tagId)
          ? selected.filter((id) => id !== tagId)
          : [...selected, tagId],
      };
    });
  };
  return (
    <MysticScreen scroll maxWidth={1120}>
      <MysticHeader
        eyebrow={t('insights.eyebrow')}
        title={t('insights.title')}
        subtitle={t('insights.subtitle')}
      />
      <Pressable
        accessibilityLabel={
          filtersExpanded
            ? t('insights.filters.collapseAccessibility')
            : t('insights.filters.editAccessibility')
        }
        accessibilityRole="button"
        accessibilityState={{ expanded: filtersExpanded }}
        onPress={() => setFiltersExpanded((current) => !current)}
        style={({ pressed }) => [styles.filterSummary, pressed ? styles.pressed : null]}
      >
        <View style={styles.filterSummaryCopy}>
          <Text variant="muted">{t('insights.filters.current')}</Text>
          <Text>{filterSummary}</Text>
        </View>
        <View style={styles.inlineAction}>
          <Text style={styles.actionText}>
            {filtersExpanded ? t('insights.filters.collapse') : t('insights.filters.edit')}
          </Text>
          <Ionicons
            color={theme.colors.primarySoft}
            name={filtersExpanded ? 'chevron-up' : 'chevron-down'}
            size={18}
          />
        </View>
      </Pressable>
      {filtersExpanded ? (
        <View style={styles.card}>
          <Text variant="subtitle">{t('insights.filters.title')}</Text>
          <Text variant="muted">{t('insights.filters.description')}</Text>
          <Text>Topic</Text>
          <View style={styles.wrap}>
            <FilterButton
              active={!filter.topicId}
              label={t('insights.filters.allTopics')}
              onPress={() => {
                setFilter((current) => ({
                  ...current,
                  topicId: undefined,
                  questionTagIds: undefined,
                }));
              }}
            />
            {topics.map(({ topic }) => (
              <FilterButton
                active={filter.topicId === topic.id}
                key={topic.id}
                label={topic.title}
                onPress={() => {
                  setFilter((current) => ({
                    ...current,
                    topicId: topic.id,
                    questionTagIds: undefined,
                  }));
                }}
              />
            ))}
          </View>
          <Text>{t('insights.filters.questionTags')}</Text>
          {filter.topicId ? (
            <View style={styles.wrap}>
              <FilterButton
                active={!filter.questionTagIds || filter.questionTagIds.length === 0}
                label={t('insights.filters.all')}
                onPress={() => {
                  setFilter((current) => ({ ...current, questionTagIds: undefined }));
                }}
              />
              {questionTagOptions.map((tag) => (
                <FilterButton
                  active={(filter.questionTagIds ?? []).includes(tag.questionTagId)}
                  key={tag.questionTagId ?? 'unclassified'}
                  label={`${tag.label} · ${tag.readingCount}`}
                  onPress={() => toggleQuestionTag(tag.questionTagId)}
                />
              ))}
            </View>
          ) : (
            <Text variant="muted">{t('insights.filters.chooseTopic')}</Text>
          )}
          <Text>{t('insights.filters.range')}</Text>
          <View style={styles.wrap}>
            {(
              [
                ['all', t('insights.filters.all')],
                ['today', t('insights.filters.today')],
                ['7days', t('insights.filters.last7')],
                ['30days', t('insights.filters.last30')],
                ['custom', t('insights.filters.custom')],
              ] as const
            ).map(([preset, label]) => (
              <FilterButton
                active={datePreset === preset}
                key={preset}
                label={label}
                onPress={() => selectDatePreset(preset)}
              />
            ))}
          </View>
          {datePreset === 'custom' ? (
            <View style={styles.dateInputs}>
              <DateField
                label={t('insights.filters.start')}
                onPress={() => setDatePickerField('from')}
                value={filter.dateFrom ?? ''}
              />
              <DateField
                label={t('insights.filters.end')}
                onPress={() => setDatePickerField('to')}
                value={filter.dateTo ?? ''}
              />
            </View>
          ) : null}
          <InsightsDatePickerModal
            label={
              datePickerField === 'from'
                ? t('insights.filters.chooseStart')
                : t('insights.filters.chooseEnd')
            }
            onClose={() => setDatePickerField(null)}
            onSelect={(value) => {
              if (datePickerField === 'from') {
                setFilter((current) => ({ ...current, dateFrom: value }));
              }
              if (datePickerField === 'to') {
                setFilter((current) => ({ ...current, dateTo: value }));
              }
            }}
            value={datePickerField === 'from' ? filter.dateFrom : filter.dateTo}
            visible={datePickerField !== null}
          />
          <View style={styles.wrap}>
            <FilterButton
              active={filter.includeDrafts}
              label={
                filter.includeDrafts
                  ? t('insights.filters.includeDrafts')
                  : t('insights.filters.excludeDrafts')
              }
              onPress={() =>
                setFilter((current) => ({ ...current, includeDrafts: !current.includeDrafts }))
              }
            />
            <FilterButton
              active={false}
              label={t('insights.filters.reset')}
              onPress={() => {
                setFilter({ ...defaultStatisticsFilter });
                setDatePreset('all');
              }}
            />
          </View>
          {result.filterError ? (
            <Text accessibilityLiveRegion="polite" style={styles.errorText}>
              {t('insights.filters.invalidRange')}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View accessibilityRole="tablist" style={styles.viewTabs}>
        {INSIGHTS_VIEWS.map((view) => (
          <ViewTab
            active={activeView === view.id}
            key={view.id}
            label={t(`insights.views.${view.id}`)}
            onPress={() => {
              setShowCardResults(false);
              setActiveView(view.id);
            }}
          />
        ))}
      </View>
      {loading ? <Text accessibilityRole="progressbar">{t('insights.loading')}</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite">{error}</Text> : null}
      {!loading && !error && result.readingCount.count === 0 ? (
        <View style={styles.card}>
          <Text variant="subtitle">{t('insights.emptyTitle')}</Text>
          <Text variant="muted">{t('insights.emptyDescription')}</Text>
        </View>
      ) : null}
      {result.readingCount.count > 0 ? (
        <>
          {activeView === 'overview' ? (
            <>
              <View style={styles.grid}>
                <Metric
                  label={t('insights.metrics.readings')}
                  value={result.readingCount.count}
                  onPress={first(result.readingCount.readingIds)}
                />
                <Metric
                  label={t('insights.metrics.cards')}
                  value={result.cardCount.count}
                  onPress={first(result.cardCount.readingIds)}
                />
                <Metric
                  label={t('insights.metrics.last7')}
                  value={result.recent7Days.count}
                  onPress={first(result.recent7Days.readingIds)}
                />
                <Metric
                  label={t('insights.metrics.last30')}
                  value={result.recent30Days.count}
                  onPress={first(result.recent30Days.readingIds)}
                />
              </View>
              <View style={styles.card}>
                <Text variant="subtitle">{t('insights.overview.orientation')}</Text>
                <StatBar
                  label={t('insights.overview.upright')}
                  count={result.orientationDistribution.upright.count}
                  ratio={result.orientationDistribution.upright.ratio}
                  onPress={first(result.orientationDistribution.upright.readingIds)}
                />
                <StatBar
                  label={t('insights.overview.reversed')}
                  count={result.orientationDistribution.reversed.count}
                  ratio={result.orientationDistribution.reversed.ratio}
                  onPress={first(result.orientationDistribution.reversed.readingIds)}
                />
              </View>
              <View style={styles.card}>
                <Text variant="subtitle">{t('insights.overview.dual')}</Text>
                <Text variant="muted">{t('insights.overview.dualDescription')}</Text>
                <StatBar
                  label={t('insights.overview.left')}
                  count={result.dualReversalDistribution.left.count}
                  ratio={result.dualReversalDistribution.left.ratio}
                  onPress={first(result.dualReversalDistribution.left.readingIds)}
                />
                <StatBar
                  label={t('insights.overview.right')}
                  count={result.dualReversalDistribution.right.count}
                  ratio={result.dualReversalDistribution.right.ratio}
                  onPress={first(result.dualReversalDistribution.right.readingIds)}
                />
              </View>
              <View style={styles.card}>
                <Text variant="subtitle">{t('insights.overview.arcana')}</Text>
                <StatBar
                  label={t('insights.overview.major')}
                  count={result.majorArcanaRatio.count}
                  ratio={result.majorArcanaRatio.ratio}
                  onPress={first(result.majorArcanaRatio.readingIds)}
                />
                <StatBar
                  label={t('insights.overview.minor')}
                  count={result.minorArcanaRatio.count}
                  ratio={result.minorArcanaRatio.ratio}
                  onPress={first(result.minorArcanaRatio.readingIds)}
                />
              </View>
              <View style={styles.card}>
                <Text variant="subtitle">{t('insights.overview.suits')}</Text>
                {(
                  [
                    ['wands', t('insights.overview.wands')],
                    ['cups', t('insights.overview.cups')],
                    ['swords', t('insights.overview.swords')],
                    ['pentacles', t('insights.overview.pentacles')],
                  ] as const
                ).map(([key, label]) => (
                  <StatBar
                    count={result.suitDistribution[key].count}
                    key={key}
                    label={label}
                    onPress={first(result.suitDistribution[key].readingIds)}
                    ratio={result.suitDistribution[key].ratio}
                  />
                ))}
              </View>
            </>
          ) : null}
          {activeView === 'cards' ? (
            <View style={styles.card}>
              <Text variant="subtitle">{t('insights.cards.title')}</Text>
              <Text variant="muted">{t('insights.cards.description')}</Text>
              <TextInput
                accessibilityLabel={t('insights.cards.searchAccessibility')}
                onChangeText={(value) => {
                  setCardQuery(value);
                  setSelectedCardId(null);
                  setShowCardResults(true);
                }}
                onBlur={() => {
                  setTimeout(() => setShowCardResults(false), 100);
                }}
                onFocus={() => setShowCardResults(true)}
                onSubmitEditing={() => {
                  if (cardChoices[0]) selectCard(cardChoices[0].tarotCard.id);
                }}
                placeholder={t('insights.cards.searchPlaceholder')}
                placeholderTextColor={theme.colors.textMuted}
                style={styles.input}
                value={cardQuery}
              />
              {showCardResults ? (
                <View style={styles.searchResults}>
                  <ScrollView
                    keyboardShouldPersistTaps="handled"
                    nestedScrollEnabled
                    style={styles.searchResultsViewport}
                  >
                    {cardChoices.map((card) => (
                      <Pressable
                        accessibilityLabel={t('insights.cards.choiceAccessibility', {
                          card: readingCopyCardName(card.tarotCard, language),
                          count: card.totalCount,
                        })}
                        accessibilityRole="button"
                        key={card.tarotCard.id}
                        onPress={() => selectCard(card.tarotCard.id)}
                        style={({ pressed }) => [
                          styles.searchResult,
                          pressed ? styles.pressed : null,
                        ]}
                      >
                        <View style={styles.searchResultCopy}>
                          <Text>{readingCopyCardName(card.tarotCard, language)}</Text>
                        </View>
                        <Text style={styles.countBadge}>
                          {t('insights.cards.count', { count: card.totalCount })}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  {cardChoices.length === 0 ? (
                    <Text variant="muted">{t('insights.cards.noMatches')}</Text>
                  ) : null}
                </View>
              ) : null}
              {selectedCard ? (
                <View style={styles.cardInsight}>
                  <Text variant="subtitle">
                    {t('insights.cards.summary', {
                      card: readingCopyCardName(selectedCard.tarotCard, language),
                      count: selectedCard.totalCount,
                    })}
                  </Text>
                  <Text variant="muted">
                    {t('insights.cards.directions', {
                      left: selectedCard.leftCount,
                      reversed: selectedCard.ordinaryReversedCount,
                      right: selectedCard.rightCount,
                      upright: selectedCard.uprightCount,
                    })}
                  </Text>
                  <View style={styles.wrap}>
                    {(
                      [
                        ['all', t('insights.cards.all')],
                        ['upright', t('insights.overview.upright')],
                        ['reversed', t('insights.cards.ordinaryReversed')],
                        ['left', t('insights.overview.left')],
                        ['right', t('insights.overview.right')],
                      ] as const
                    ).map(([value, label]) => (
                      <FilterButton
                        active={cardDirection === value}
                        key={value}
                        label={label}
                        onPress={() => {
                          setCardDirection(value);
                          setShowAllInterpretations(false);
                        }}
                      />
                    ))}
                  </View>
                  <FilterButton
                    active={interpretedOnly}
                    label={t('insights.cards.interpretedOnly')}
                    onPress={() => {
                      setInterpretedOnly((current) => !current);
                      setShowAllInterpretations(false);
                    }}
                  />
                  <Text>
                    {t('insights.cards.matching', { count: selectedOccurrences.length })}
                  </Text>
                  {visibleOccurrences.map((occurrence, index) => (
                    <View
                      key={`${occurrence.readingId}:${index}`}
                      style={styles.interpretationItem}
                    >
                      <Text variant="muted">
                        {formatOccurrenceDate(
                          occurrence.readingAt,
                          occurrence.readingTimezone,
                          language,
                        )}{' '}
                        ·{' '}
                        {reversalStateLabel(
                          occurrence.orientation,
                          occurrence.reversalVariant,
                          language,
                        )}
                      </Text>
                      <Text>{occurrence.questionText}</Text>
                      <Text variant={occurrence.interpretation ? 'body' : 'muted'}>
                        {occurrence.interpretation ?? t('insights.cards.noInterpretation')}
                      </Text>
                      <CompactOpenReading onOpen={() => open(occurrence.readingId)} />
                    </View>
                  ))}
                  {selectedOccurrences.length === 0 ? (
                    <Text variant="muted">{t('insights.cards.noDirection')}</Text>
                  ) : null}
                  {selectedOccurrences.length > 5 ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setShowAllInterpretations((current) => !current)}
                      style={styles.textButton}
                    >
                      <Text style={styles.actionText}>
                        {showAllInterpretations
                          ? t('insights.cards.collapse')
                          : t('insights.cards.showAll', { count: selectedOccurrences.length })}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : (
                <Text variant="muted">{t('insights.cards.choose')}</Text>
              )}
            </View>
          ) : null}
          {activeView === 'trends' ? (
            <View style={styles.grid}>
              <Metric
                label={t('insights.metrics.last7')}
                onPress={first(result.recent7Days.readingIds)}
                value={result.recent7Days.count}
              />
              <Metric
                label={t('insights.metrics.last30')}
                onPress={first(result.recent30Days.readingIds)}
                value={result.recent30Days.count}
              />
            </View>
          ) : null}
          {activeView === 'trends' ? (
            <View style={styles.card}>
              <Text variant="subtitle">{t('insights.trends.streaks')}</Text>
              {result.streaks.length === 0 ? (
                <Text variant="muted">{t('insights.trends.noStreaks')}</Text>
              ) : (
                result.streaks.slice(0, showAllStreaks ? undefined : 3).map((streak) => (
                  <View key={streak.tarotCard.id} style={styles.item}>
                    <Text>
                      {t('insights.trends.streak', {
                        card: readingCopyCardName(streak.tarotCard, language),
                        count: streak.consecutiveReadings,
                      })}
                    </Text>
                    <CollapsibleReadingLinks readingIds={streak.readingIds} onOpen={open} />
                  </View>
                ))
              )}
              {result.streaks.length > 3 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowAllStreaks((current) => !current)}
                  style={styles.textButton}
                >
                  <Text style={styles.actionText}>
                    {showAllStreaks
                      ? t('insights.trends.collapseStreaks')
                      : t('insights.trends.allStreaks')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {activeView === 'trends' && result.comparison ? (
            <View style={styles.card}>
              <Text variant="subtitle">{t('insights.trends.comparison')}</Text>
              <Comparison
                label={t('insights.metrics.readings')}
                value={result.comparison.readingChangePercent}
              />
              <Comparison
                label={t('insights.metrics.cards')}
                value={result.comparison.cardChangePercent}
              />
              <CollapsibleReadingLinks
                readingIds={result.comparison.current.readings.readingIds}
                onOpen={open}
              />
            </View>
          ) : null}
          {activeView === 'trends' ? (
            <View style={styles.card}>
              <Text variant="subtitle">{t('insights.trends.sources')}</Text>
              <Text>
                {result.trace.readingCount} {t('insights.metrics.readings')}
              </Text>
              <Text>
                {result.trace.cardCount} {t('insights.metrics.cards')}
              </Text>
              <CollapsibleReadingLinks readingIds={result.trace.readingIds} onOpen={open} />
            </View>
          ) : null}
        </>
      ) : null}
    </MysticScreen>
  );
}
function ViewTab({
  active,
  label,
  onPress,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  const { styles } = useInsightsStyles();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.viewTab, active ? styles.viewTabActive : null]}
    >
      <Text style={active ? styles.viewTabTextActive : undefined}>{label}</Text>
    </Pressable>
  );
}
function FilterButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { styles } = useInsightsStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.filter, active ? styles.active : null]}
    >
      <Text style={active ? styles.activeText : null}>{label}</Text>
    </Pressable>
  );
}
function DateField({
  label,
  onPress,
  value,
}: {
  label: string;
  onPress: () => void;
  value: string;
}) {
  const { styles, theme } = useInsightsStyles();
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityLabel={`${label}, ${value || t('insights.filters.notSelected')}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.dateField, styles.dateInput, pressed ? styles.pressed : null]}
    >
      <View style={styles.dateFieldCopy}>
        <Text variant="muted">{label}</Text>
        <Text>{value || t('insights.filters.chooseDate')}</Text>
      </View>
      <Ionicons color={theme.colors.primarySoft} name="calendar-outline" size={21} />
    </Pressable>
  );
}
function Metric({ label, value, onPress }: { label: string; value: number; onPress?: () => void }) {
  const { styles } = useInsightsStyles();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!onPress}
      onPress={onPress}
      style={styles.metric}
    >
      <Text variant="subtitle">{value}</Text>
      <Text variant="muted">{label}</Text>
    </Pressable>
  );
}
function Comparison({ label, value }: { label: string; value: number | null }) {
  const { styles } = useInsightsStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <Text>{label}</Text>
      <Text>
        {value === null
          ? t('insights.trends.noComparison')
          : `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`}
      </Text>
    </View>
  );
}
function CompactOpenReading({ onOpen }: { onOpen: () => void }) {
  const { styles } = useInsightsStyles();
  const { t } = useTranslation();
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} style={styles.textButton}>
      <Text style={styles.actionText}>{t('insights.actions.openReading')}</Text>
    </Pressable>
  );
}
function CollapsibleReadingLinks({
  readingIds,
  onOpen,
}: {
  readingIds: string[];
  onOpen: (id: string) => void;
}) {
  const { styles, theme } = useInsightsStyles();
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={styles.traceSection}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((current) => !current)}
        style={styles.inlineAction}
      >
        <Text style={styles.actionText}>
          {expanded
            ? t('insights.actions.collapseSources')
            : t('insights.actions.showSources', { count: readingIds.length })}
        </Text>
        <Ionicons
          color={theme.colors.primarySoft}
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={16}
        />
      </Pressable>
      {expanded ? <ReadingTraceLinks readingIds={readingIds} onOpen={onOpen} /> : null}
    </View>
  );
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    actionText: {
      color: theme.colors.primarySoft,
      fontWeight: '700',
    },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs },
    filter: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.md,
    },
    active: { backgroundColor: theme.colors.primary },
    activeText: { color: theme.colors.textPrimary },
    dateInput: {
      flex: 1,
      minWidth: 180,
    },
    dateField: {
      alignItems: 'center',
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      minHeight: 62,
      paddingHorizontal: theme.spacing.md,
    },
    dateFieldCopy: {
      gap: theme.spacing.xs,
    },
    dateInputs: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    errorText: {
      color: theme.colors.danger,
    },
    filterSummary: {
      alignItems: 'center',
      backgroundColor: theme.colors.glassElevated,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: 1,
      flexDirection: 'row',
      gap: theme.spacing.md,
      justifyContent: 'space-between',
      minHeight: 64,
      padding: theme.spacing.md,
    },
    filterSummaryCopy: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    input: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      color: theme.colors.textPrimary,
      minHeight: 48,
      paddingHorizontal: theme.spacing.md,
    },
    card: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: theme.borders.hairline,
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    metric: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: theme.borders.hairline,
      minWidth: '45%',
      padding: theme.spacing.md,
    },
    item: {
      borderBottomColor: theme.colors.divider,
      borderBottomWidth: 1,
      gap: theme.spacing.xs,
      paddingBottom: theme.spacing.sm,
    },
    cardInsight: {
      gap: theme.spacing.md,
    },
    interpretationItem: {
      borderTopColor: theme.colors.divider,
      borderTopWidth: 1,
      gap: theme.spacing.xs,
      paddingTop: theme.spacing.sm,
    },
    inlineAction: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: theme.spacing.xs,
    },
    pressed: {
      opacity: 0.72,
    },
    searchResult: {
      alignItems: 'center',
      borderBottomColor: theme.colors.divider,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: theme.spacing.md,
      justifyContent: 'space-between',
      minHeight: 52,
      paddingVertical: theme.spacing.sm,
    },
    searchResultCopy: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    searchResults: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
    },
    searchResultsViewport: {
      maxHeight: 300,
    },
    countBadge: {
      color: theme.colors.primarySoft,
      fontWeight: '700',
    },
    textButton: {
      alignSelf: 'flex-start',
      justifyContent: 'center',
      minHeight: 44,
    },
    traceSection: {
      gap: theme.spacing.xs,
    },
    viewTab: {
      alignItems: 'center',
      borderBottomColor: theme.colors.divider,
      borderBottomWidth: 2,
      flex: 1,
      justifyContent: 'center',
      minHeight: 48,
      minWidth: 72,
      paddingHorizontal: theme.spacing.sm,
    },
    viewTabActive: {
      borderBottomColor: theme.colors.primarySoft,
    },
    viewTabTextActive: {
      color: theme.colors.primarySoft,
      fontWeight: '700',
    },
    viewTabs: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: theme.borders.hairline,
      flexDirection: 'row',
      overflow: 'hidden',
    },
    row: { flexDirection: 'row', justifyContent: 'space-between' },
  });
}
