import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Share, View } from 'react-native';

import {
  EmptyMysticState,
  GlassPanel,
  MoonButton,
  MysticHeader,
  MysticScreen,
  MysticText,
  SectionLabel,
} from '@/components/mystic';
import { TarotCardDisplay } from '@/features/draw/components/TarotCardDisplay';
import {
  buildAIPromptText,
  buildPlainCopyText,
  canBuildReadingCopyText,
  copyReadingText,
  readingCopyCardName,
  readingCopyGenericCard,
  readingCopyGenericPosition,
  readingCopyFeedback,
  readingCopyPosition,
  readingCopySpreadName,
} from '@/features/draw/copyReadingPrompt';
import type { DrawSession } from '@/features/draw/drawTypes';
import { formatFollowUpDate } from '@/features/followups/followUpDate';
import { useReadingFollowUps } from '@/features/followups/useFollowUps';
import {
  buildReadingShareText,
  deleteReadingAfterConfirmation,
} from '@/features/readings/readingDetailActions';
import { ReadingCardInterpretationEditor } from '@/features/readings/components/ReadingCardInterpretationEditor';
import { buildSavedReadingCopyInput } from '@/features/readings/readingCopyInput';
import { originalDrawSessionId } from '@/features/readings/readingReviewTable';
import { useReadingDetail } from '@/features/readings/useReadings';
import { spreadRepository } from '@/features/spreads/spreadRepository';
import {
  drawSessionRepository,
  readingRepository,
} from '@/repositories/repositoryFactory';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function formatReadingDateTime(value: string, timeZone: string, language: string): string {
  return new Intl.DateTimeFormat(language, {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export default function ReadingDetailScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const params = useLocalSearchParams<{ readingId?: string | string[] }>();
  const readingId = firstRouteParam(params.readingId);
  const {
    data: detail,
    error_message: errorMessage,
    is_loading: isLoading,
    reload,
  } = useReadingDetail(readingId);
  const { items: followUps } = useReadingFollowUps(readingId);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isActing, setIsActing] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [copySourceLoading, setCopySourceLoading] = useState(false);
  const [sourceSession, setSourceSession] = useState<DrawSession | null>(null);
  const copyNoticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!detail) {
      setSourceSession(null);
      setCopySourceLoading(false);
      return;
    }
    const sessionId = originalDrawSessionId(detail);
    if (!sessionId) {
      setSourceSession(null);
      setCopySourceLoading(false);
      return;
    }
    let active = true;
    setCopySourceLoading(true);
    void drawSessionRepository
      .get(sessionId)
      .then((session) => {
        if (active) setSourceSession(session);
      })
      .catch(() => {
        if (active) setSourceSession(null);
      })
      .finally(() => {
        if (active) setCopySourceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [detail]);

  useEffect(
    () => () => {
      if (copyNoticeTimer.current) clearTimeout(copyNoticeTimer.current);
    },
    [],
  );

  const copyInput = useMemo(
    () => (detail ? buildSavedReadingCopyInput(detail, sourceSession, language) : null),
    [detail, language, sourceSession],
  );
  const copyFeedback = readingCopyFeedback(language);

  const deleteReading = async () => {
    if (!detail) return;
    setActionError(null);
    setIsActing(true);
    try {
      await deleteReadingAfterConfirmation(readingRepository, detail.reading.id, true);
      router.replace({ pathname: '/topics/[topicId]', params: { topicId: detail.topic.id } });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('readingDetail.errors.delete'));
    } finally {
      setIsActing(false);
    }
  };

  const confirmDelete = () => {
    if (!detail) return;
    Alert.alert(
      t('readingDetail.deleteConfirm.title'),
      t('readingDetail.deleteConfirm.message', {
        cards: detail.cards.length,
        followUps: followUps.length,
      }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('readingDetail.deleteConfirm.confirm'),
          style: 'destructive',
          onPress: () => void deleteReading(),
        },
      ],
    );
  };

  const shareReading = async () => {
    if (!detail || isActing) return;
    setActionError(null);
    try {
      await Share.share({ message: buildReadingShareText(detail, language) });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('readingDetail.errors.share'));
    }
  };

  const showCopyNotice = (message: string) => {
    setCopyNotice(message);
    if (copyNoticeTimer.current) clearTimeout(copyNoticeTimer.current);
    copyNoticeTimer.current = setTimeout(() => setCopyNotice(null), 2600);
  };

  const copySavedReading = async (kind: 'plain' | 'ai') => {
    if (!copyInput || copySourceLoading || !canBuildReadingCopyText(copyInput)) {
      showCopyNotice(copyFeedback.unavailable);
      return;
    }
    const result = await copyReadingText(
      copyInput,
      kind === 'plain' ? buildPlainCopyText : buildAIPromptText,
      Clipboard.setStringAsync,
    );
    showCopyNotice(
      result === 'failure'
        ? copyFeedback.failure
        : kind === 'plain'
          ? copyFeedback.plainSuccess
          : copyFeedback.aiSuccess,
    );
  };

  if (isLoading && detail === null) {
    return (
      <MysticScreen>
        <EmptyMysticState
          description={t('readingDetail.loading.description')}
          title={t('readingDetail.loading.title')}
        />
      </MysticScreen>
    );
  }

  if (errorMessage) {
    return (
      <MysticScreen>
        <MysticHeader onBack={() => router.back()} title={t('readingDetail.loadError.header')} />
        <EmptyMysticState
          actionLabel={t('readingDetail.loadError.retry')}
          description={errorMessage}
          onAction={() => void reload()}
          title={t('readingDetail.loadError.title')}
        />
      </MysticScreen>
    );
  }

  if (!detail) {
    return (
      <MysticScreen>
        <MysticHeader onBack={() => router.back()} title={t('readingDetail.missing.header')} />
        <EmptyMysticState
          actionLabel={t('readingDetail.missing.back')}
          description={t('readingDetail.missing.description')}
          onAction={() => router.replace('/topics')}
          title={t('readingDetail.missing.title')}
        />
      </MysticScreen>
    );
  }

  const spread = detail.reading.spread_id
    ? spreadRepository.resolveSpread(
        detail.reading.spread_id,
        detail.reading.spread_id === 'open' ? detail.cards.length : undefined,
      )
    : null;
  const customSpreadSnapshot = detail.reading.custom_spread_snapshot ?? null;
  const sourceDrawSessionId = originalDrawSessionId(detail);
  const canCopy = Boolean(
    copyInput && !copySourceLoading && canBuildReadingCopyText(copyInput),
  );

  return (
    <MysticScreen maxWidth={980} scroll>
      <MysticHeader
        onBack={() => router.back()}
        subtitle={formatReadingDateTime(
          detail.reading.reading_at,
          detail.reading.reading_timezone,
          language,
        )}
        title={t('readingDetail.headerTitle')}
      />

      <GlassPanel variant="elevated">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          <MysticText style={{ color: theme.colors.primarySoft }} variant="caption">
            {detail.topic.title}
          </MysticText>
          <MysticText
            style={{
              color:
                detail.reading.status === 'draft' ? theme.status.draft : theme.status.completed,
              fontWeight: '700',
            }}
            variant="caption"
          >
            {t(`readingDetail.status.${detail.reading.status === 'draft' ? 'draft' : 'saved'}`)}
          </MysticText>
          {detail.question_tags.map((tag) => (
            <MysticText key={tag.id} style={{ color: theme.colors.warm }} variant="caption">
              #{tag.name}
            </MysticText>
          ))}
        </View>
        <MysticText variant="display">{detail.question_text}</MysticText>
        <View style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
          <MoonButton
            disabled={!canCopy}
            label={t('copyReading.actions.copy')}
            onPress={() => void copySavedReading('plain')}
            style={{
              flex: 0.8,
              minHeight: 38,
              minWidth: 0,
              paddingHorizontal: theme.spacing.xs,
              paddingVertical: theme.spacing.xs,
            }}
            variant="secondary"
          />
          <MoonButton
            disabled={!canCopy}
            label={t('copyReading.actions.aiCopy')}
            onPress={() => void copySavedReading('ai')}
            style={{
              flex: 0.8,
              minHeight: 38,
              minWidth: 0,
              paddingHorizontal: theme.spacing.xs,
              paddingVertical: theme.spacing.xs,
            }}
            variant="secondary"
          />
          <MoonButton
            label={t('readingDetail.actions.table')}
            onPress={() =>
              router.push({
                pathname: '/readings/[readingId]/table',
                params: { readingId: detail.reading.id },
              })
            }
            style={{
              flex: 1.4,
              minHeight: 38,
              minWidth: 0,
              paddingHorizontal: theme.spacing.xs,
              paddingVertical: theme.spacing.xs,
            }}
            variant="secondary"
          />
        </View>
        {copyNotice ? (
          <MysticText accessibilityLiveRegion="polite" variant="caption">
            {copyNotice}
          </MysticText>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {detail.question_template ? (
            <MoonButton
              label={t('readingDetail.actions.sameQuestionHistory')}
              onPress={() =>
                router.push({
                  pathname: '/questions/history',
                  params: {
                    currentReadingId: detail.reading.id,
                    questionTemplateId: detail.question_template!.id,
                    topicId: detail.topic.id,
                  },
                })
              }
              variant="ghost"
            />
          ) : null}
        </View>
      </GlassPanel>

      <View style={{ gap: theme.spacing.md }}>
        <SectionLabel
          description={
            customSpreadSnapshot?.name ??
            (detail.reading.spread_id
              ? readingCopySpreadName(detail.reading.spread_id, language)
              : null) ??
            t('readingDetail.cards.noSpread')
          }
          title={t('readingDetail.cards.title')}
        />
        {detail.cards.length > 0 ? (
          <View
            style={{
              alignItems: 'stretch',
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: theme.spacing.md,
              justifyContent: 'center',
            }}
          >
            {detail.cards.map(({ reading_card: readingCard, tarot_card: tarotCard }) => {
              const spreadPosition = spread?.positions.find(
                (position) => position.id === readingCard.spreadPositionId,
              );
              const customPosition =
                customSpreadSnapshot?.positions.find(
                  (position) => position.sourcePositionId === readingCard.spreadPositionId,
                ) ??
                customSpreadSnapshot?.positions.find(
                  (position) => position.positionIndex === readingCard.position_order,
                );
              const localizedPosition = readingCopyPosition(
                customSpreadSnapshot ? '' : readingCard.spreadPositionId ?? '',
                customPosition?.title ??
                  readingCard.position_name ??
                  spreadPosition?.title ??
                  readingCopyGenericPosition(readingCard.position_order, language),
                customPosition?.description ?? spreadPosition?.description,
                language,
              );
              return (
                <GlassPanel
                  key={readingCard.id}
                  style={{ flexBasis: 250, flexGrow: 1, maxWidth: 340 }}
                  variant="subtle"
                >
                  {readingCard.tarot_card_id !== null ? (
                    <TarotCardDisplay
                      cardId={readingCard.tarot_card_id}
                      name={
                        tarotCard
                          ? readingCopyCardName(tarotCard, language)
                          : readingCopyGenericCard(readingCard.position_order, language)
                      }
                      orientation={readingCard.orientation}
                      reversalVariant={readingCard.reversalVariant}
                      size="standard"
                    />
                  ) : (
                    <EmptyMysticState
                      description={t('readingDetail.cards.missingDescription')}
                      title={t('readingDetail.cards.missingTitle')}
                    />
                  )}
                  <View style={{ gap: theme.spacing.xs }}>
                    <MysticText style={{ color: theme.colors.warm }} variant="caption">
                      {localizedPosition.name ??
                        readingCopyGenericPosition(readingCard.position_order, language)}
                    </MysticText>
                    {localizedPosition.description ? (
                      <MysticText variant="caption">
                        {localizedPosition.description}
                      </MysticText>
                    ) : null}
                  </View>
                  <ReadingCardInterpretationEditor
                    interpretation={readingCard.interpretation ?? null}
                    onSave={async (value) => {
                      const updated = await readingRepository.updateReadingCardInterpretation(
                        readingCard.id,
                        value,
                      );
                      return updated.interpretation ?? null;
                    }}
                  />
                </GlassPanel>
              );
            })}
          </View>
        ) : (
          <EmptyMysticState
            description={t('readingDetail.cards.emptyDraftDescription')}
            title={t('readingDetail.cards.emptyDraftTitle')}
          />
        )}
      </View>

      <View style={{ gap: theme.spacing.md }}>
        <SectionLabel
          description={t('readingDetail.overall.description')}
          title={t('readingDetail.overall.title')}
        />
        <GlassPanel variant="elevated">
          <MysticText variant={detail.reading.interpretation ? 'body' : 'muted'}>
            {detail.reading.interpretation ?? t('readingDetail.overall.empty')}
          </MysticText>
        </GlassPanel>
      </View>

      <View style={{ gap: theme.spacing.md }}>
        <SectionLabel
          description={t('readingDetail.realityFeedback.description')}
          title={t('readingDetail.realityFeedback.title')}
        />
        <GlassPanel variant="subtle">
          <MysticText variant={detail.reading.reality_feedback ? 'body' : 'muted'}>
            {detail.reading.reality_feedback ?? t('readingDetail.realityFeedback.empty')}
          </MysticText>
        </GlassPanel>
      </View>

      <View style={{ gap: theme.spacing.md }}>
        <SectionLabel title={t('readingDetail.followUps.title')} />
        {followUps.length === 0 ? (
          <EmptyMysticState
            actionLabel={t('readingDetail.actions.scheduleFollowUp')}
            description={t('readingDetail.followUps.emptyDescription')}
            onAction={() =>
              router.push({ pathname: '/followups/new', params: { readingId: detail.reading.id } })
            }
            title={t('readingDetail.followUps.emptyTitle')}
          />
        ) : (
          followUps.map((followUp) => (
            <GlassPanel key={followUp.id} variant="subtle">
              <MysticText variant="cardTitle">
                {followUp.outcome
                  ? t(`readingDetail.followUps.outcomes.${followUp.outcome}`)
                  : t('readingDetail.followUps.pending')}
              </MysticText>
              <MysticText variant="caption">
                {t('readingDetail.followUps.scheduled', {
                  date: formatFollowUpDate(
                    followUp.scheduledFor,
                    detail.reading.reading_timezone,
                    language,
                  ),
                })}
              </MysticText>
              <MoonButton
                label={t('readingDetail.followUps.view')}
                onPress={() =>
                  router.push({
                    pathname: '/followups/[followUpId]',
                    params: { followUpId: followUp.id },
                  })
                }
                variant="secondary"
              />
            </GlassPanel>
          ))
        )}
      </View>

      <GlassPanel variant="subtle">
        <SectionLabel
          description={t('readingDetail.recordActions.description')}
          title={t('readingDetail.recordActions.title')}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          <MoonButton
            label={t('readingDetail.actions.edit')}
            onPress={() =>
              router.push({ pathname: '/readings/edit', params: { readingId: detail.reading.id } })
            }
            variant="secondary"
          />
          <MoonButton
            label={t('readingDetail.actions.share')}
            onPress={() => void shareReading()}
            variant="ghost"
          />
          <MoonButton
            label={t('readingDetail.actions.scheduleFollowUp')}
            onPress={() =>
              router.push({ pathname: '/followups/new', params: { readingId: detail.reading.id } })
            }
            variant="ghost"
          />
          {sourceDrawSessionId ? (
            <MoonButton
              label={t('readingDetail.actions.sourceDraw')}
              onPress={() => router.push(`/draw/${sourceDrawSessionId}` as never)}
              variant="ghost"
            />
          ) : null}
          <MoonButton
            label={t('readingDetail.actions.delete')}
            onPress={confirmDelete}
            variant="destructive"
          />
        </View>
        <View
          style={{
            borderTopColor: theme.colors.divider,
            borderTopWidth: 1,
            gap: 2,
            paddingTop: theme.spacing.md,
          }}
        >
          <MysticText variant="caption">
            {t('readingDetail.dates.created', {
              date: formatReadingDateTime(
                detail.reading.created_at,
                detail.reading.reading_timezone,
                language,
              ),
            })}
          </MysticText>
          <MysticText variant="caption">
            {t('readingDetail.dates.updated', {
              date: formatReadingDateTime(
                detail.reading.updated_at,
                detail.reading.reading_timezone,
                language,
              ),
            })}
          </MysticText>
        </View>
      </GlassPanel>

      {actionError ? (
        <MysticText accessibilityLiveRegion="polite" style={{ color: theme.colors.danger }}>
          {actionError}
        </MysticText>
      ) : null}
    </MysticScreen>
  );
}
