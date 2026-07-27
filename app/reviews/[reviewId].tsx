import { useEffect, useState, type PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Alert, StyleSheet, TextInput, View } from 'react-native';
import {
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import { reviewCoordinator } from '@/features/reviews/reviewCoordinator';
import { formatReviewPeriod, signedDelta } from '@/features/reviews/reviewPresentation';
import type { Review } from '@/features/reviews/reviewTypes';
import { ReadingTraceLinks } from '@/features/statistics/components/ReadingTraceLinks';
import { reviewRepository } from '@/repositories/repositoryFactory';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { RECORD_TEXT_MAX_LENGTH } from '@/domain/recordText';
import { normalizeLanguage } from '@/i18n/languagePreference';
import { readingCopyCardName } from '@/features/draw/copyReadingPrompt';

export default function ReviewDetailScreen() {
  const router = useRouter();
  const styles = useReviewDetailStyles();
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const { reviewId } = useLocalSearchParams<{ reviewId: string }>();
  const [review, setReview] = useState<Review | null>(null);
  const [summary, setSummary] = useState('');
  const [changed, setChanged] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!reviewId) return;
    void reviewRepository
      .getReview(reviewId)
      .then(async (value) => {
        if (!active) return;
        setReview(value);
        setSummary(value?.personalSummary ?? '');
        setChanged(value ? await reviewCoordinator.hasSourceChanged(value) : false);
        setError(value ? null : t('reviews.errors.notFound'));
      })
      .catch(() => active && setError(t('reviews.errors.load')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reviewId, t]);

  const saveSummary = async () => {
    if (!review || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      setReview(await reviewRepository.updateSummary(review.id, summary || null));
    } catch {
      setError(t('reviews.errors.saveSummary'));
    } finally {
      setSubmitting(false);
    }
  };
  const regenerate = async () => {
    if (!review || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      setReview(await reviewCoordinator.regenerate(review));
      setChanged(false);
    } catch {
      setError(t('reviews.errors.regenerate'));
    } finally {
      setSubmitting(false);
    }
  };
  const confirmDelete = () =>
    review &&
    Alert.alert(t('reviews.detail.deleteTitle'), t('reviews.detail.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('reviews.detail.deleteConfirm'),
        style: 'destructive',
        onPress: () =>
          void reviewRepository.deleteReview(review.id).then(
            () => router.replace('/reviews' as Href),
            () => setError(t('reviews.errors.delete')),
          ),
      },
    ]);
  const openReading = (id: string) => router.push(`/readings/${id}`);

  if (loading)
    return (
      <Screen>
        <Text accessibilityRole="progressbar">{t('reviews.detail.loading')}</Text>
      </Screen>
    );
  if (!review)
    return (
      <Screen>
        <Text accessibilityLiveRegion="polite">{error ?? t('reviews.errors.notFound')}</Text>
        <Button label={t('reviews.detail.back')} onPress={() => router.replace('/reviews' as Href)} />
      </Screen>
    );
  const snapshot = review.statisticsSnapshot;
  return (
    <Screen maxWidth={920} scroll>
      <MysticHeader
        eyebrow={review.reviewType === 'weekly' ? t('reviews.weekly') : t('reviews.monthly')}
        onBack={() => router.back()}
        title={formatReviewPeriod(review, language)}
      />
      <Text>
        {review.timezone} ·{' '}
        {review.status === 'in_progress' ? t('reviews.inProgress') : t('reviews.completePeriod')}
      </Text>
      {changed ? (
        <View style={styles.notice}>
          <Text>{t('reviews.detail.sourceChanged')}</Text>
          <Button
            label={
              submitting ? t('reviews.detail.regenerating') : t('reviews.detail.regenerate')
            }
            disabled={submitting}
            onPress={() => void regenerate()}
          />
        </View>
      ) : null}
      {error ? <Text accessibilityLiveRegion="polite">{error}</Text> : null}
      <View style={styles.metrics}>
        <Metric label={t('insights.metrics.readings')} value={snapshot.current.readingCount.count} />
        <Metric label={t('insights.metrics.cards')} value={snapshot.current.cardCount.count} />
      </View>
      <Section title={t('reviews.activeTopics')}>
        {snapshot.activeTopics[0] ? (
          <>
            <Text>
              {snapshot.activeTopics[0].topicTitle} · {snapshot.activeTopics[0].readingCount}{' '}
              {t('insights.metrics.readings')}
            </Text>
            <ReadingTraceLinks
              readingIds={snapshot.activeTopics[0].readingIds}
              onOpen={openReading}
            />
          </>
        ) : (
          <Text variant="muted">{t('reviews.noReadings')}</Text>
        )}
      </Section>
      <Section title={t('reviews.topCards')}>
        {snapshot.topCards.length === 0 ? (
          <Text variant="muted">{t('reviews.noCards')}</Text>
        ) : (
          snapshot.topCards.slice(0, 5).map((card) => (
            <View key={card.tarotCard.id} style={styles.item}>
              <Text>
                {t('reviews.cardCount', {
                  card: readingCopyCardName(card.tarotCard, language),
                  count: card.totalCount,
                })}{' '}
                · {t('insights.cards.directions', {
                  left: card.leftCount,
                  reversed: card.ordinaryReversedCount,
                  right: card.rightCount,
                  upright: card.uprightCount,
                })}
              </Text>
              <ReadingTraceLinks readingIds={card.readingIds} onOpen={openReading} />
            </View>
          ))
        )}
      </Section>
      <Section title={t('reviews.detail.firstAppearances')}>
        {snapshot.firstEverCards.length === 0 ? (
          <Text variant="muted">{t('reviews.detail.noFirstAppearances')}</Text>
        ) : (
          snapshot.firstEverCards.map((card) => (
            <View key={card.tarotCard.id} style={styles.item}>
              <Text>
                {t('reviews.detail.firstAppearance', {
                  card: readingCopyCardName(card.tarotCard, language),
                  count: card.appearanceCountInPeriod,
                })}
              </Text>
              <ReadingTraceLinks readingIds={card.readingIds} onOpen={openReading} />
            </View>
          ))
        )}
      </Section>
      <Section title={t('reviews.detail.comparison')}>
        <Text>
          {t('insights.metrics.readings')}:{' '}
          {signedDelta(
            snapshot.current.readingCount.count - snapshot.previous.readingCount.count,
            language,
          )}
        </Text>
        <Text>
          {t('insights.metrics.cards')}:{' '}
          {signedDelta(
            snapshot.current.cardCount.count - snapshot.previous.cardCount.count,
            language,
          )}
        </Text>
        {snapshot.previous.readingCount.count === 0 ? (
          <Text variant="muted">{t('reviews.detail.noPrevious')}</Text>
        ) : null}
        {snapshot.largestIncreases.map((item) => (
          <View key={`up-${item.tarotCard.id}`} style={styles.item}>
            <Text>
              {readingCopyCardName(item.tarotCard, language)}: {signedDelta(item.absoluteDelta, language)}
            </Text>
            <ReadingTraceLinks readingIds={item.currentSourceReadingIds} onOpen={openReading} />
          </View>
        ))}
        {snapshot.largestDecreases.map((item) => (
          <View key={`down-${item.tarotCard.id}`} style={styles.item}>
            <Text>
              {readingCopyCardName(item.tarotCard, language)}: {signedDelta(item.absoluteDelta, language)}
            </Text>
            <ReadingTraceLinks readingIds={item.previousSourceReadingIds} onOpen={openReading} />
          </View>
        ))}
      </Section>
      <Section title={t('reviews.detail.newAndMissing')}>
        {snapshot.newlyAppearingCards.length === 0 &&
        snapshot.noLongerAppearingCards.length === 0 ? (
          <Text variant="muted">{t('reviews.detail.insufficient')}</Text>
        ) : null}
        {snapshot.newlyAppearingCards.map((item) => (
          <View key={`new-${item.tarotCard.id}`} style={styles.item}>
            <Text>
              {t('reviews.detail.newAppearance', {
                card: readingCopyCardName(item.tarotCard, language),
                count: item.currentCount,
              })}
            </Text>
            <ReadingTraceLinks readingIds={item.currentSourceReadingIds} onOpen={openReading} />
          </View>
        ))}
        {snapshot.noLongerAppearingCards.map((item) => (
          <View key={`gone-${item.tarotCard.id}`} style={styles.item}>
            <Text>
              {t('reviews.detail.missingAppearance', {
                card: readingCopyCardName(item.tarotCard, language),
                count: item.previousCount,
              })}
            </Text>
            <ReadingTraceLinks readingIds={item.previousSourceReadingIds} onOpen={openReading} />
          </View>
        ))}
      </Section>
      <Section title={t('reviews.detail.suitChanges')}>
        {(['wands', 'cups', 'swords', 'pentacles'] as const).map((suit) => {
          const value = snapshot.suitChanges[suit];
          return (
            <View key={suit} style={styles.item}>
              <Text>
                {t(`insights.overview.${suit}`)}: {value.previousCount} → {value.currentCount},{' '}
                {signedDelta(value.absoluteDelta, language)}
              </Text>
              <ReadingTraceLinks readingIds={value.currentSourceReadingIds} onOpen={openReading} />
            </View>
          );
        })}
      </Section>
      <Section title={t('reviews.detail.orientationChanges')}>
        {(['upright', 'reversed'] as const).map((orientation) => {
          const value = snapshot.orientationChanges[orientation];
          return (
            <View key={orientation} style={styles.item}>
              <Text>
                {t('reviews.detail.orientationChange', {
                  current: value.currentCount,
                  orientation:
                    orientation === 'upright'
                      ? t('insights.overview.upright')
                      : t('insights.overview.reversed'),
                  previous: value.previousCount,
                  ratio: `${(value.ratioDelta * 100).toFixed(1)}%`,
                })}
              </Text>
              <ReadingTraceLinks readingIds={value.currentSourceReadingIds} onOpen={openReading} />
            </View>
          );
        })}
      </Section>
      <Section title={t('reviews.detail.topQuestions')}>
        {snapshot.topQuestions.length === 0 ? (
          <Text variant="muted">{t('reviews.detail.noQuestions')}</Text>
        ) : (
          snapshot.topQuestions.map((question) => (
            <View
              key={`${question.questionTemplateId}:${question.questionText}`}
              style={styles.item}
            >
              <Text>
                {t('reviews.detail.questionCount', {
                  count: question.readingCount,
                  question: question.questionText,
                })}
              </Text>
              <ReadingTraceLinks readingIds={question.readingIds} onOpen={openReading} />
            </View>
          ))
        )}
      </Section>
      <Section title={t('reviews.detail.sources')}>
        <Text>
          {review.sourceReadingIds.length} {t('insights.metrics.readings')}
        </Text>
        <ReadingTraceLinks readingIds={review.sourceReadingIds} onOpen={openReading} />
      </Section>
      <Text variant="subtitle">{t('reviews.detail.mySummary')}</Text>
      <TextInput
        accessibilityLabel={t('reviews.summaryAccessibility')}
        multiline
        maxLength={RECORD_TEXT_MAX_LENGTH}
        value={summary}
        onChangeText={setSummary}
        placeholderTextColor={theme.colors.textMuted}
        style={styles.summary}
      />
      <Button
        label={submitting ? t('reviews.saving') : t('reviews.detail.saveSummary')}
        disabled={submitting}
        onPress={() => void saveSummary()}
      />
      <Button label={t('reviews.detail.delete')} onPress={confirmDelete} />
    </Screen>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  const styles = useReviewDetailStyles();
  return (
    <View style={styles.metric}>
      <Text variant="subtitle">{value}</Text>
      <Text variant="muted">{label}</Text>
    </View>
  );
}
function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <GlassPanel>
      <Text variant="subtitle">{title}</Text>
      {children}
    </GlassPanel>
  );
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    notice: {
      backgroundColor: theme.colors.glassElevated,
      borderColor: theme.colors.warning,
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
    item: {
      borderBottomColor: theme.colors.divider,
      borderBottomWidth: 1,
      gap: theme.spacing.xs,
      paddingBottom: theme.spacing.sm,
    },
    summary: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: theme.borders.hairline,
      color: theme.colors.textPrimary,
      minHeight: 160,
      padding: theme.spacing.md,
      textAlignVertical: 'top',
    },
  });
}

function useReviewDetailStyles() {
  const { theme } = useAppTheme();
  return createStyles(theme);
}
