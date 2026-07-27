import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import {
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import { reviewCoordinator } from '@/features/reviews/reviewCoordinator';
import {
  getReviewPeriod,
  reviewPeriodAnchorDate,
  shiftReviewPeriod,
} from '@/features/reviews/reviewPeriod';
import { formatReviewPeriod, reviewDetailRoute } from '@/features/reviews/reviewPresentation';
import type { ReviewPreview, ReviewType } from '@/features/reviews/reviewTypes';
import { useReviewList } from '@/features/reviews/useReviews';
import { ReadingTraceLinks } from '@/features/statistics/components/ReadingTraceLinks';
import {
  defaultStatisticsFilter,
  type StatisticsFilter,
} from '@/features/statistics/statisticsTypes';
import { reviewRepository } from '@/repositories/repositoryFactory';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { RECORD_TEXT_MAX_LENGTH } from '@/domain/recordText';
import { normalizeLanguage } from '@/i18n/languagePreference';
import { readingCopyCardName } from '@/features/draw/copyReadingPrompt';

const localTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export default function ReviewsScreen() {
  const router = useRouter();
  const styles = useReviewStyles();
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const [now] = useState(() => new Date().toISOString());
  const [reviewType, setReviewType] = useState<ReviewType>('weekly');
  const [anchor, setAnchor] = useState(now.slice(0, 10));
  const [timezone, setTimezone] = useState(localTimezone);
  const [filter, setFilter] = useState<StatisticsFilter>(defaultStatisticsFilter);
  const [preview, setPreview] = useState<ReviewPreview | null>(null);
  const [summary, setSummary] = useState('');
  const [existingId, setExistingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { reviews, loading: listLoading, error: listError } = useReviewList(reviewType);
  const period = useMemo(() => {
    try {
      return getReviewPeriod(reviewType, `${anchor}T12:00:00.000Z`, timezone, now);
    } catch {
      return null;
    }
  }, [anchor, now, reviewType, timezone]);

  useEffect(() => {
    let active = true;
    if (!period) {
      setPreview(null);
      setLoading(false);
      setError(t('reviews.errors.invalidDate'));
      return;
    }
    setLoading(true);
    void Promise.all([
      reviewCoordinator.preview(
        reviewType,
        `${anchor}T12:00:00.000Z`,
        timezone,
        filter.includeDrafts,
      ),
      reviewRepository.getReviewForPeriod({
        reviewType,
        periodStart: period.periodStart,
        timezone,
      }),
    ])
      .then(([value, saved]) => {
        if (active) {
          setPreview(value);
          setExistingId(saved?.id ?? null);
          setError(null);
        }
      })
      .catch(() => active && setError(t('reviews.errors.preview')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [anchor, filter.includeDrafts, period, reviewType, t, timezone]);

  const move = (direction: -1 | 1) => {
    if (!period) return;
    try {
      setAnchor(reviewPeriodAnchorDate(shiftReviewPeriod(period, direction, now)));
    } catch {
      setError(t('reviews.errors.future'));
    }
  };
  const save = async () => {
    if (!preview || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const review = await reviewCoordinator.create(preview, summary || null);
      router.replace(reviewDetailRoute(review.id));
    } catch {
      setError(t('reviews.errors.save'));
    } finally {
      setSubmitting(false);
    }
  };
  const openReading = (id: string) => router.push(`/readings/${id}`);

  return (
    <Screen maxWidth={920} scroll>
      <MysticHeader
        eyebrow={t('reviews.eyebrow')}
        onBack={() => router.back()}
        subtitle={t('reviews.subtitle')}
        title={t('reviews.title')}
      />
      <View style={styles.row}>
        <Choice
          label={t('reviews.weekly')}
          active={reviewType === 'weekly'}
          onPress={() => setReviewType('weekly')}
        />
        <Choice
          label={t('reviews.monthly')}
          active={reviewType === 'monthly'}
          onPress={() => setReviewType('monthly')}
        />
      </View>
      <View style={styles.row}>
        <Button label={t('reviews.previous')} onPress={() => move(-1)} />
        <Button label={t('reviews.next')} onPress={() => move(1)} />
      </View>
      <TextInput
        accessibilityLabel={t('reviews.anchorDate')}
        value={anchor}
        onChangeText={setAnchor}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={theme.colors.textMuted}
        style={styles.input}
      />
      <TextInput
        accessibilityLabel={t('reviews.timezone')}
        value={timezone}
        onChangeText={setTimezone}
        placeholder="Asia/Shanghai"
        placeholderTextColor={theme.colors.textMuted}
        style={styles.input}
      />
      <Choice
        label={t('reviews.includeDrafts', {
          value: filter.includeDrafts ? t('reviews.yes') : t('reviews.no'),
        })}
        active={filter.includeDrafts}
        onPress={() => setFilter({ ...filter, includeDrafts: !filter.includeDrafts })}
      />
      {period ? (
        <View style={styles.card}>
          <Text variant="subtitle">{formatReviewPeriod(period, language)}</Text>
          <Text>{period.timezone}</Text>
          <Text variant="muted">
            {period.isInProgress ? t('reviews.inProgress') : t('reviews.completePeriod')}
          </Text>
        </View>
      ) : null}
      {loading ? <Text accessibilityRole="progressbar">{t('reviews.previewLoading')}</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite">{error}</Text> : null}
      {preview && !loading ? (
        <>
          <View style={styles.metrics}>
            <Metric label={t('insights.metrics.readings')} value={preview.snapshot.current.readingCount.count} />
            <Metric label={t('insights.metrics.cards')} value={preview.snapshot.current.cardCount.count} />
          </View>
          <View style={styles.card}>
            <Text variant="subtitle">{t('reviews.activeTopics')}</Text>
            {preview.snapshot.activeTopics[0] ? (
              <>
                <Text>
                  {preview.snapshot.activeTopics[0].topicTitle} ·{' '}
                  {preview.snapshot.activeTopics[0].readingCount} {t('insights.metrics.readings')}
                </Text>
                <ReadingTraceLinks
                  readingIds={preview.snapshot.activeTopics[0].readingIds}
                  onOpen={openReading}
                />
              </>
            ) : (
              <Text variant="muted">{t('reviews.noReadings')}</Text>
            )}
          </View>
          <View style={styles.card}>
            <Text variant="subtitle">{t('reviews.topCards')}</Text>
            {preview.snapshot.topCards[0] ? (
              <>
                <Text>
                  {t('reviews.cardCount', {
                    card: readingCopyCardName(preview.snapshot.topCards[0].tarotCard, language),
                    count: preview.snapshot.topCards[0].totalCount,
                  })}
                </Text>
                <ReadingTraceLinks
                  readingIds={preview.snapshot.topCards[0].readingIds}
                  onOpen={openReading}
                />
              </>
            ) : (
              <Text variant="muted">{t('reviews.noCards')}</Text>
            )}
          </View>
          <TextInput
            accessibilityLabel={t('reviews.summaryAccessibility')}
            multiline
            maxLength={RECORD_TEXT_MAX_LENGTH}
            value={summary}
            onChangeText={setSummary}
            placeholder={t('reviews.summaryPlaceholder')}
            placeholderTextColor={theme.colors.textMuted}
            style={[styles.input, styles.summary]}
          />
          {existingId ? (
            <Button
              label={t('reviews.openSaved')}
              onPress={() => router.push(reviewDetailRoute(existingId))}
            />
          ) : (
            <Button
              label={submitting ? t('reviews.saving') : t('reviews.save')}
              disabled={submitting}
              onPress={() => void save()}
            />
          )}
        </>
      ) : null}
      <View style={styles.card}>
        <Text variant="subtitle">{t('reviews.saved')}</Text>
        {listLoading ? <Text accessibilityRole="progressbar">{t('reviews.listLoading')}</Text> : null}
        {listError ? <Text accessibilityLiveRegion="polite">{listError}</Text> : null}
        {!listLoading && reviews.length === 0 ? (
          <Text variant="muted">{t('reviews.noneSaved')}</Text>
        ) : (
          reviews.map((review) => (
            <Pressable
              accessibilityRole="button"
              key={review.id}
              onPress={() => router.push(reviewDetailRoute(review.id))}
              style={styles.saved}
            >
              <Text>
                {review.reviewType === 'weekly' ? t('reviews.weekly') : t('reviews.monthly')} ·{' '}
                {review.periodStart.slice(0, 10)}
              </Text>
              <Text variant="muted">
                {review.readingCount} {t('insights.metrics.readings')} · {review.cardCount}{' '}
                {t('insights.metrics.cards')}
              </Text>
            </Pressable>
          ))
        )}
      </View>
    </Screen>
  );
}

function Choice({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const styles = useReviewStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.choice, active ? styles.active : null]}
    >
      <Text style={active ? styles.activeText : null}>{label}</Text>
    </Pressable>
  );
}
function Metric({ label, value }: { label: string; value: number }) {
  const styles = useReviewStyles();
  return (
    <View style={styles.metric}>
      <Text variant="subtitle">{value}</Text>
      <Text variant="muted">{label}</Text>
    </View>
  );
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    choice: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.pill,
      borderWidth: theme.borders.hairline,
      justifyContent: 'center',
      minHeight: 44,
      paddingHorizontal: theme.spacing.md,
    },
    active: { backgroundColor: theme.colors.primary },
    activeText: { color: theme.colors.textPrimary },
    input: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: theme.borders.hairline,
      color: theme.colors.textPrimary,
      minHeight: 48,
      padding: theme.spacing.md,
    },
    summary: { minHeight: 140, textAlignVertical: 'top' },
    card: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: theme.borders.hairline,
      gap: theme.spacing.sm,
      padding: theme.spacing.lg,
    },
    metrics: { flexDirection: 'row', gap: theme.spacing.sm },
    metric: {
      backgroundColor: theme.colors.glassElevated,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: theme.borders.hairline,
      flex: 1,
      padding: theme.spacing.lg,
    },
    saved: {
      borderBottomColor: theme.colors.divider,
      borderBottomWidth: 1,
      justifyContent: 'center',
      minHeight: 52,
      paddingVertical: theme.spacing.sm,
    },
  });
}

function useReviewStyles() {
  const { theme } = useAppTheme();
  return createStyles(theme);
}
