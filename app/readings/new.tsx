import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  EmptyMysticState,
  GlassPanel,
  MysticHeader,
  MysticScreen,
  MysticText as Text,
} from '@/components/mystic';
import { getCurrentTimeZone } from '@/features/topics/topicPresentation';
import { ReadingForm } from '@/features/readings/components/ReadingForm';
import { buildInitialReadingFormValues } from '@/features/readings/readingFormState';
import { navigateAfterReadingSave } from '@/features/readings/readingSaveNavigation';
import {
  drawSessionCardsToForm,
  drawSessionCardsForReading,
  getActiveDrawSession,
  preferCurrentDrawSession,
} from '@/features/draw/drawSessionStore';
import { drawSessionRepository, readingRepository } from '@/repositories/repositoryFactory';
import type { DrawSession } from '@/features/draw/drawTypes';
import {
  toReadingCreateInput,
  type ReadingFormValues,
} from '@/features/readings/readingSchema';
import { createSubmissionGuard } from '@/features/readings/submissionGuard';
import { readingCopySpreadName } from '@/features/draw/copyReadingPrompt';
import { normalizeLanguage } from '@/i18n/languagePreference';
import { useReadingFormContext } from '@/features/readings/useReadings';
import { useUnsavedChangesGuard } from '@/features/readings/useUnsavedChangesGuard';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function NewReadingScreen() {
  const router = useRouter();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const params = useLocalSearchParams<{
    topicId?: string | string[];
    questionTemplateId?: string | string[];
    questionText?: string | string[];
    questionTagId?: string | string[];
    drawSessionId?: string | string[];
  }>();
  const topicId = firstRouteParam(params.topicId);
  const questionTemplateId = firstRouteParam(params.questionTemplateId);
  const questionText = firstRouteParam(params.questionText);
  const questionTagId = firstRouteParam(params.questionTagId);
  const drawSessionId = firstRouteParam(params.drawSessionId);
  const {
    data: context,
    error_message: errorMessage,
    is_loading: isLoading,
    reload,
  } = useReadingFormContext();
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [drawSession, setDrawSession] = useState<DrawSession | null>(null);
  const [drawSessionLoaded, setDrawSessionLoaded] = useState(!drawSessionId);
  const submissionGuard = useRef(createSubmissionGuard());
  const unsavedChangesCopy = useMemo(
    () => ({
      title: t('readingForm.unsaved.title'),
      message: t('readingForm.unsaved.message'),
      cancel: t('readingForm.unsaved.cancel'),
      discard: t('readingForm.unsaved.discard'),
    }),
    [t],
  );
  const { allowNextNavigation } = useUnsavedChangesGuard(
    isDirty,
    unsavedChangesCopy,
  );
  const timeZone = getCurrentTimeZone();
  useEffect(() => {
    if (!drawSessionId) return;
    void drawSessionRepository
      .get(drawSessionId)
      .then(async (session) => {
        let resolved = preferCurrentDrawSession(session, getActiveDrawSession(drawSessionId));
        // If the route read briefly misses the just-created draft, ask the
        // repository for its active draft before mounting an empty form. This
        // covers a cold navigation where the in-memory session is unavailable.
        if (!resolved) {
          const activeDraft = await drawSessionRepository.getActiveDraft();
          resolved = activeDraft?.id === drawSessionId ? activeDraft : null;
        }
        setDrawSession(resolved);
        setDrawSessionLoaded(true);
      })
      .catch(async () => {
        // The draw screen keeps the latest draft in memory while its write
        // queue settles. If the first database read races that queue (or is
        // briefly unavailable), still carry the active session into the
        // Reading form instead of mounting an empty card list.
        let activeSession = getActiveDrawSession(drawSessionId);
        if (!activeSession) {
          try {
            const activeDraft = await drawSessionRepository.getActiveDraft();
            activeSession = activeDraft?.id === drawSessionId ? activeDraft : null;
          } catch {
            // Keep the original loading fallback below; the form will show
            // its normal error state if the repository remains unavailable.
          }
        }
        if (activeSession) setDrawSession(activeSession);
        setDrawSessionLoaded(true);
      });
  }, [drawSessionId]);
  const initialValues = useMemo(() => {
    if (!context) {
      return null;
    }

    const sourceTopicId = drawSession?.configuration.sourceTopicId ?? topicId;
    const sourceQuestionTemplateId =
      drawSession?.configuration.sourceQuestionTemplateId ?? questionTemplateId;
    const values = buildInitialReadingFormValues(
      context,
      {
        topic_id: sourceTopicId,
        question_template_id: sourceQuestionTemplateId,
        temporary_question: sourceQuestionTemplateId
          ? undefined
          : (drawSession?.configuration.questionText ?? questionText),
        question_tag_id: questionTagId,
      },
      new Date(),
      timeZone,
    );
    return drawSession
      ? {
          ...values,
          spread_id:
            drawSession.configuration.spreadId === 'free-table' ||
            drawSession.configuration.customSpreadSnapshot
              ? null
              : drawSession.configuration.spreadId,
          custom_spread_id: drawSession.configuration.customSpreadId ?? null,
          custom_spread_snapshot: drawSession.configuration.customSpreadSnapshot ?? null,
          cards: drawSessionCardsToForm(drawSession),
        }
      : values;
  }, [context, drawSession, questionTagId, questionTemplateId, questionText, timeZone, topicId]);

  const saveReading = async (values: ReadingFormValues, status: 'draft' | 'completed') => {
    await submissionGuard.current.run(async () => {
      setIsSaving(true);
      setSaveError(null);

      try {
        let sessionForSave = drawSession;
        // The form is normally mounted only after the route session has
        // loaded, but native navigation can still submit during that handoff.
        // Resolve the route session one last time before serialising cards so
        // a transient null React state cannot create a cardless Reading.
        if (!sessionForSave && drawSessionId) {
          let persistedSession: DrawSession | null = null;
          try {
            persistedSession = await drawSessionRepository.get(drawSessionId);
          } catch {
            // The in-memory session below is still authoritative while the
            // draw write queue is settling; do not discard it just because a
            // read raced a temporary network failure.
          }
          sessionForSave = preferCurrentDrawSession(
            persistedSession,
            getActiveDrawSession(drawSessionId),
          );
          if (!sessionForSave) {
            const activeDraft = await drawSessionRepository.getActiveDraft();
            if (activeDraft?.id === drawSessionId) sessionForSave = activeDraft;
          }
          if (sessionForSave) setDrawSession(sessionForSave);
        }
        if (sessionForSave?.status === 'draft') {
          const latestSession = preferCurrentDrawSession(
            await drawSessionRepository.get(sessionForSave.id),
            getActiveDrawSession(sessionForSave.id),
          );
          if (!latestSession) {
            const activeDraft = await drawSessionRepository.getActiveDraft();
            if (activeDraft?.id === sessionForSave.id) {
              sessionForSave = activeDraft;
            } else {
              throw new Error('The draw session no longer exists.');
            }
          }
          if (sessionForSave?.status === 'saved') {
            if (!sessionForSave.linkedReadingId) {
              throw new Error('The saved draw session has no linked Reading.');
            }
            allowNextNavigation();
            navigateAfterReadingSave(router, sessionForSave.linkedReadingId, true);
            return;
          }
          if (latestSession) {
            sessionForSave = latestSession;
            setDrawSession(latestSession);
          }
        }

        // A draw route must never fall through to a cardless Reading. The
        // session snapshot is the source of truth for cards drawn on the
        // table; if it cannot be resolved, stop before creating any record.
        if (drawSessionId && !sessionForSave) {
          throw new Error('The draw session could not be loaded. Please return to the table and try again.');
        }

        // The draw screen writes its session through a coalescing queue. If
        // navigation happened while the form was mounting, React Hook Form
        // may still contain its blank/manual defaults even though the current
        // DrawSession already has cards. Fill that gap from the session rather
        // than allowing a completed Reading to be saved without its cards.
        // A fixed question can provide named, but still empty, card slots.
        // Those slots are not evidence that the form contains the cards drawn
        // in the current session. Reconcile against the session snapshot so a
        // loading race cannot save a partial or cardless Reading.
        const valuesForSave =
          sessionForSave && sessionForSave.cards.length > 0
            ? {
                ...values,
                cards: drawSessionCardsForReading(sessionForSave, values.cards),
              }
            : values;
        const reading = await readingRepository.createReading(
          toReadingCreateInput(valuesForSave, status, timeZone),
        );
        if (sessionForSave?.status === 'draft') {
          await drawSessionRepository.update(sessionForSave.id, {
            cards: sessionForSave.cards,
            configuration: sessionForSave.configuration,
            spreadId: sessionForSave.spreadId,
            status: 'saved',
            linkedReadingId: reading.id,
          });
        }
        allowNextNavigation();
        navigateAfterReadingSave(router, reading.id, sessionForSave !== null);
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : t('readingForm.new.saveError'));
      } finally {
        setIsSaving(false);
      }
    });
  };

  return (
    <MysticScreen scroll maxWidth={900}>
      <MysticHeader
        eyebrow={t(drawSessionId ? 'readingForm.new.drawEyebrow' : 'readingForm.new.physicalEyebrow')}
        title={t('readingForm.new.title')}
        subtitle={t('readingForm.new.subtitle')}
        onBack={() => router.back()}
      />

      {isLoading ? (
        <GlassPanel variant="subtle">
          <Text variant="muted">{t('readingForm.new.loading')}</Text>
        </GlassPanel>
      ) : null}

      {!isLoading && errorMessage ? (
        <EmptyMysticState
          title={t('readingForm.new.loadErrorTitle')}
          description={errorMessage}
          actionLabel={t('readingForm.new.reload')}
          onAction={() => void reload()}
        />
      ) : null}

      {!isLoading && !errorMessage && context && initialValues && drawSessionLoaded ? (
        <View>
          <ReadingForm
            context={context}
            initialValues={initialValues}
            isSaving={isSaving}
            reversalMode={drawSession?.configuration.reversalMode}
            onCreateTopic={() => router.push('/topics/new')}
            onDirtyChange={setIsDirty}
            onSave={saveReading}
            saveError={saveError}
            unspecifiedSpreadLabel={
              drawSession?.configuration.spreadId === 'free-table'
                ? readingCopySpreadName('free-table', language) ?? undefined
                : undefined
            }
          />
        </View>
      ) : null}
    </MysticScreen>
  );
}
