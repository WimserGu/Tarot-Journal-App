import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen,
  MysticText as Text,
  SectionLabel,
} from '@/components/mystic';
import { tarotCards } from '@/domain/tarotCards';
import { CustomSpreadPlacementGuides } from '@/features/customSpreads/components/CustomSpreadPlacementGuides';
import { OrientedTableCardFrame } from '@/features/customSpreads/components/OrientedTableCardFrame';
import {
  cardsForCustomSpreadDeck,
  customSpreadCardLimit,
  customSpreadInitialPlacement,
  customSpreadPosition,
} from '@/features/customSpreads/customSpreadDraw';
import { customSpreadSnapshot } from '@/features/customSpreads/customSpreadTypes';
import type { CustomSpread } from '@/features/customSpreads/customSpreadTypes';
import { cardBoundsForPosition } from '@/features/customSpreads/customSpreadLayout';
import { DrawToolbar } from '@/features/draw/components/DrawToolbar';
import {
  buildAIPromptText,
  buildPlainCopyText,
  canCopyRevealedReading,
  copyReadingText,
  readingCopyCardName,
  readingCopyGenericCard,
  readingCopyPosition,
  readingCopyFeedback,
  readingCopySpreadName,
  readingCopySpreadType,
  type BuildReadingCopyTextInput,
} from '@/features/draw/copyReadingPrompt';
import { CARD_TABLE_HEIGHT, CARD_TABLE_WIDTH } from '@/features/draw/components/CardArtwork';
import { DraggableTableCard } from '@/features/draw/components/DraggableTableCard';
import { FocusCardModal } from '@/features/draw/components/FocusCardModal';
import { RevealCard } from '@/features/draw/components/RevealCard';
import { RevealProgress } from '@/features/draw/components/RevealProgress';
import { SpreadPlacementGuides } from '@/features/draw/components/SpreadPlacementGuides';
import { TableEdge } from '@/features/draw/components/TableEdge';
import { TarotTableSurface } from '@/features/draw/components/TarotTableSurface';
import { createHiddenDeck, remainingHiddenDeck } from '@/features/draw/hiddenDeck';
import { drawModeForSession, drawRouteForSession } from '@/features/draw/drawModeRoutes';
import { createLatestDrawSessionWriteQueue } from '@/features/draw/drawSessionWriteQueue';
import {
  FREE_TABLE_REVERSAL_OPTIONS,
  resolveFreeTableReversal,
  reversalModeForDraw,
} from '@/features/draw/freeTableReversal';
import { reversalAccessibilityLabel } from '@/features/draw/reversalPresentation';
import {
  revealAllCards,
  revealCard,
  ritualState,
  setCardNote,
} from '@/features/draw/drawRitual';
import { setActiveDrawSession } from '@/features/draw/drawSessionStore';
import {
  DEFAULT_DRAW_CONFIGURATION,
  type DrawSession,
  type NormalizedTablePlacement,
  type ReversalMode,
} from '@/features/draw/drawTypes';
import {
  nextTableZIndex,
  initialTablePlacement,
  placementFromWindowDrop,
  tablePlacementKey,
  tableStateForSession,
  type WindowTableBounds,
  updateTablePlacement,
  withInitialTablePlacement,
} from '@/features/draw/tablePlacement';
import {
  IDENTITY_TABLE_VIEWPORT,
  pointInUnscaledTable,
  type TableViewportTransform,
} from '@/features/draw/tableZoom';
import { customSpreadRepository, drawSessionRepository } from '@/repositories/repositoryFactory';
import { spreadRepository } from '@/features/spreads/spreadRepository';
import {
  preloadTarotCardBack,
  preloadTarotCardFront,
} from '@/features/tarot/artwork/tarotArtworkPreload';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function DrawScreen({
  initialMode,
  customSpreadId: _customSpreadId,
}: {
  initialMode?: 'table' | 'single' | 'three' | 'custom';
  customSpreadId?: string;
} = {}) {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string | string[];
    questionText?: string | string[];
    topicId?: string | string[];
    questionTemplateId?: string | string[];
  }>();
  const [question, setQuestion] = useState(() => firstRouteParam(params.questionText) ?? '');
  const [reversalMode, setReversalMode] = useState<ReversalMode>(
    DEFAULT_DRAW_CONFIGURATION.reversalMode,
  );
  const [session, setSession] = useState<DrawSession | null>(null);
  const [draft, setDraft] = useState<DrawSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [customSpread, setCustomSpread] = useState<CustomSpread | null | undefined>(
    initialMode === 'custom' ? undefined : null,
  );
  const [tableBounds, setTableBounds] = useState({ width: 0, height: 0 });
  const [windowTableBounds, setWindowTableBounds] = useState<WindowTableBounds | null>(null);
  const tableViewportRef = useRef<TableViewportTransform>(IDENTITY_TABLE_VIEWPORT);
  const copyNoticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (copyNoticeTimer.current) clearTimeout(copyNoticeTimer.current);
    },
    [],
  );
  useEffect(() => {
    void preloadTarotCardBack();
  }, []);
  useEffect(() => {
    tableViewportRef.current = IDENTITY_TABLE_VIEWPORT;
  }, [session?.id]);
  const version = useRef(0);
  const sessionRef = useRef<DrawSession | null>(null);
  const writeQueue = useMemo(
    () =>
      createLatestDrawSessionWriteQueue((next) =>
        drawSessionRepository.update(next.id, {
          cards: next.cards,
          configuration: next.configuration,
          spreadId: next.spreadId,
        }),
      ),
    [],
  );
  const cardsById = useMemo(() => new Map(tarotCards.map((card) => [card.id, card])), []);
  const mode = initialMode ?? firstRouteParam(params.mode);
  const modeTitle =
    mode === 'single'
      ? t('draw.modeNames.single')
      : mode === 'three'
        ? t('draw.modeNames.three')
        : mode === 'custom'
          ? customSpread?.name ?? t('draw.modeNames.custom')
          : t('draw.modeNames.free');
  const availableCards = useMemo(
    () => cardsForCustomSpreadDeck(tarotCards, customSpread),
    [customSpread],
  );
  const draftMode = draft ? drawModeForSession(draft) : null;
  const draftRoute = draft ? drawRouteForSession(draft) : '/draw/table';
  const draftMatchesCurrentMode = draft
    ? (mode === 'table' && draftMode === 'free-table') ||
      (mode === 'single' && draftMode === 'single-card') ||
      (mode === 'three' && draftMode === 'three-cards') ||
      (mode === 'custom' &&
        draftMode === 'custom' &&
        draft.configuration.customSpreadId === _customSpreadId)
    : false;
  const chooseMode = (route: '/draw/table' | '/draw/single' | '/draw/three-card') => {
    if (!draft) {
      router.push(route);
      return;
    }
    const selectedMatchesDraft =
      (route === '/draw/table' && draftMode === 'free-table') ||
      (route === '/draw/single' && draftMode === 'single-card') ||
      (route === '/draw/three-card' && draftMode === 'three-cards');
    if (selectedMatchesDraft) {
      router.push(route);
      return;
    }
    Alert.alert(
      t('draw.draftAlert.title'),
      t('draw.draftAlert.message'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('draw.draftAlert.continue'),
          onPress: () => {
            if (Platform.OS === 'web') resumeDraftInPlace();
            else router.push(draftRoute as never);
          },
        },
        {
          text: t('draw.draftAlert.deleteAndStart'),
          style: 'destructive',
          onPress: () =>
            void drawSessionRepository.delete(draft.id).then(() => {
              setDraft(null);
              router.push(route);
            }),
        },
      ],
    );
  };
  const resumeDraftInPlace = () => {
    if (!draft) return;
    sessionRef.current = draft;
    setSession(draft);
    setActiveDrawSession(draft);
    setDraft(null);
  };
  useEffect(() => {
    void drawSessionRepository
      .getActiveDraft()
      .then(setDraft)
      .catch(() => setError(t('draw.errors.restore')));
  }, [t]);
  useEffect(() => {
    if (mode !== 'custom') return;
    if (!_customSpreadId) {
      setCustomSpread(null);
      return;
    }
    void customSpreadRepository
      .get(_customSpreadId)
      .then((value) => {
        setCustomSpread(value);
        if (value) setReversalMode(value.reversalMode);
      })
      .catch(() => setCustomSpread(null));
  }, [_customSpreadId, mode]);
  useEffect(() => {
    session?.cards.forEach((card) => {
      void preloadTarotCardFront(card.tarotCardId);
    });
  }, [session]);
  const persist = (next: DrawSession) => {
    const current = ++version.current;
    sessionRef.current = next;
    setSession(next);
    setActiveDrawSession(next);
    void writeQueue
      .enqueue(next)
      .then((saved) => {
        if (version.current === current) {
          sessionRef.current = saved;
          setActiveDrawSession(saved);
          setError(null);
        }
      })
      .catch(() => {
        if (version.current === current) {
          setError(t('draw.errors.save'));
        }
      });
  };
  const start = async () => {
    if (!question.trim() || busy) {
      setError(t('draw.errors.questionRequired'));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'custom' && !customSpread) {
        setError(t('draw.errors.incompleteSpread'));
        return;
      }
      const spreadId = mode === 'single' ? 'single-card' : mode === 'three' ? 'three-cards' : null;
      const spread = spreadId ? spreadRepository.resolveSpread(spreadId) : null;
      const snapshot = customSpread ? customSpreadSnapshot(customSpread) : undefined;
      const created = await drawSessionRepository.create({
        spreadId,
        cards: [],
        configuration: {
          ...DEFAULT_DRAW_CONFIGURATION,
          cardCount: 0,
          spreadId: snapshot ? `custom:${customSpread!.id}` : spreadId ?? 'free-table',
          spreadPositionIds:
            snapshot?.positions.map((position) => position.sourcePositionId) ??
            spread?.positions.map((position) => position.id) ??
            [],
          reversalMode: snapshot?.reversalMode ?? reversalModeForDraw(mode, reversalMode),
          questionText: question.trim(),
          sourceTopicId: firstRouteParam(params.topicId),
          sourceQuestionTemplateId: firstRouteParam(params.questionTemplateId),
          customSpreadId: customSpread?.id,
          customSpreadSnapshot: snapshot,
          hiddenDeckCardIds: createHiddenDeck(availableCards),
          ritual: { stage: 'draw', drawnCount: 0, revealedPositionIndexes: [], cardNotes: {} },
        },
      });
      sessionRef.current = created;
      setSession(created);
      setActiveDrawSession(created);
      setDraft(null);
    } catch {
      setError(t('draw.errors.start'));
    } finally {
      setBusy(false);
    }
  };
  const selectFromDeck = (tarotCardId: number, initialPlacement?: NormalizedTablePlacement) => {
    const currentSession = sessionRef.current ?? session;
    if (!currentSession) return;
    if (currentSession.cards.some((card) => card.tarotCardId === tarotCardId)) return;
    const { orientation, reversalVariant } = resolveFreeTableReversal(currentSession.configuration);
    const index = currentSession.cards.length;
    const maximumCards =
      customSpreadCardLimit(currentSession.configuration) ??
      (currentSession.configuration.spreadId === 'single-card'
        ? 1
        : currentSession.configuration.spreadId === 'three-cards'
          ? 3
          : Number.POSITIVE_INFINITY);
    if (index >= maximumCards) return;
    void preloadTarotCardFront(tarotCardId);
    const spreadPositionId =
      currentSession.configuration.spreadPositionIds[index] ?? `free-table.${index + 1}`;
    const customPosition = customSpreadPosition(
      currentSession.configuration.customSpreadSnapshot,
      index,
    );
    const ritual = ritualState(currentSession);
    const cardId = `table-${index}`;
    const configurationWithPlacement = withInitialTablePlacement(
      currentSession.configuration,
      `position:${index}`,
      index,
      customSpreadInitialPlacement(currentSession.configuration.customSpreadSnapshot, index) ??
        initialTablePlacement(currentSession.configuration.spreadId, index, initialPlacement),
    );
    persist({
      ...currentSession,
      cards: [
        ...currentSession.cards,
        {
          id: cardId,
          tarotCardId,
          positionIndex: index,
          spreadPositionId,
          positionSnapshot:
            customPosition?.title ??
            (currentSession.configuration.spreadId === 'free-table'
              ? `Card ${index + 1}`
              : (spreadRepository.getSpread(currentSession.configuration.spreadId)?.positions[index]
                  ?.title ?? `Card ${index + 1}`)),
          orientation,
          reversalVariant,
          source: 'drawn',
          drawSessionId: currentSession.id,
        },
      ],
      configuration: {
        ...configurationWithPlacement,
        cardCount: index + 1,
        spreadPositionIds:
          currentSession.configuration.spreadId === 'free-table' &&
          !currentSession.configuration.customSpreadSnapshot
            ? [...currentSession.configuration.spreadPositionIds, spreadPositionId]
            : currentSession.configuration.spreadPositionIds,
        ritual: { ...ritual, stage: 'draw', drawnCount: index + 1 },
      },
    });
  };
  if (!['table', 'single', 'three', 'custom'].includes(mode ?? ''))
    return (
      <MysticScreen scroll>
        <MysticHeader
          eyebrow={t('draw.selection.eyebrow')}
          title={t('draw.selection.title')}
          subtitle={t('draw.selection.subtitle')}
        />
        <GlassPanel style={styles.choiceCard} variant="elevated">
          <Text variant="subtitle">{t('draw.modeNames.free')}</Text>
          <Text variant="muted">{t('draw.selection.freeDescription')}</Text>
          <Button
            label={t(draftMode === 'free-table' ? 'draw.selection.continue' : 'draw.selection.start')}
            onPress={() => chooseMode('/draw/table')}
          />
        </GlassPanel>
        <GlassPanel style={styles.choiceCard}>
          <Text variant="subtitle">{t('draw.modeNames.single')}</Text>
          <Text variant="muted">{t('draw.selection.singleDescription')}</Text>
          <Button
            label={t(draftMode === 'single-card' ? 'draw.selection.continue' : 'draw.selection.start')}
            onPress={() => chooseMode('/draw/single')}
          />
        </GlassPanel>
        <GlassPanel style={styles.choiceCard}>
          <Text variant="subtitle">{t('draw.modeNames.three')}</Text>
          <Text variant="muted">{t('draw.selection.threeDescription')}</Text>
          <Button
            label={t(draftMode === 'three-cards' ? 'draw.selection.continue' : 'draw.selection.start')}
            onPress={() => chooseMode('/draw/three-card')}
          />
        </GlassPanel>
        <GlassPanel style={styles.choiceCard} variant="subtle">
          <Text variant="subtitle">{t('draw.modeNames.custom')}</Text>
          <Text variant="muted">{t('draw.selection.customDescription')}</Text>
          <Button label={t('draw.selection.chooseSpread')} onPress={() => router.push('/draw/custom')} />
        </GlassPanel>
        <View style={styles.secondaryActions}>
          <SectionLabel title={t('draw.selection.otherTitle')} description={t('draw.selection.otherDescription')} />
          <Button
            label={t('draw.selection.history')}
            variant="secondary"
            onPress={() => router.push('/draw/history' as never)}
          />
        </View>
      </MysticScreen>
    );
  if (mode === 'custom' && customSpread === undefined) {
    return <MysticScreen><ActivityIndicator color={theme.colors.moonlight} /></MysticScreen>;
  }
  if (mode === 'custom' && !customSpread) {
    return (
      <MysticScreen maxWidth={760}>
        <MysticHeader title={t('draw.modeNames.custom')} subtitle={t('draw.missingCustom.subtitle')} onBack={() => router.back()} />
        <Button label={t('draw.missingCustom.back')} onPress={() => router.replace('/draw/custom')} />
      </MysticScreen>
    );
  }
  if (!session)
    return (
      <MysticScreen scroll maxWidth={760}>
        <MysticHeader
          eyebrow={modeTitle}
          title={t('draw.prepare.title')}
          subtitle={t('draw.prepare.subtitle')}
          onBack={() => router.back()}
        />
        {draft ? (
          <GlassPanel style={styles.panel} variant="elevated">
            <Text variant="eyebrow">{t('draw.prepare.unfinished')}</Text>
            <Text>{draft.configuration.questionText ?? t('draw.prepare.untitledQuestion')}</Text>
            <Button
              label={t(draftMatchesCurrentMode ? 'draw.prepare.continueCurrent' : 'draw.prepare.continueDraft')}
              onPress={() => {
                // Mobile Safari can turn a nested Expo Router push into a
                // blank document when resuming a draft from a different draw
                // mode. The session drives the table UI, so Web can safely
                // resume in place while native keeps the canonical route.
                if (draftMatchesCurrentMode || Platform.OS === 'web') {
                  resumeDraftInPlace();
                } else {
                  router.push(draftRoute as never);
                }
              }}
            />
            <Button
              label={t('draw.prepare.discardDraft')}
              variant="destructive"
              onPress={() => void drawSessionRepository.delete(draft.id).then(() => setDraft(null))}
            />
          </GlassPanel>
        ) : (
          <>
            <GlassPanel variant="elevated">
              <SectionLabel title={t('draw.prepare.questionTitle')} description={t('draw.prepare.questionDescription')} />
              <TextInput
                accessibilityLabel={t('draw.prepare.questionTitle')}
                value={question}
                onChangeText={setQuestion}
                multiline
                placeholder={t('draw.prepare.questionPlaceholder')}
                placeholderTextColor={theme.colors.textMuted}
                style={styles.input}
              />
            </GlassPanel>
            {customSpread ? (
              <GlassPanel variant="subtle">
                <SectionLabel title={t('draw.prepare.spreadSettings')} description={t('draw.prepare.spreadSettingsDescription')} />
                <Text variant="muted">
                  {customSpread.cardCount} · {t(`draw.deckModes.${customSpread.deckMode}`)} · {t(`draw.reversalOptions.${customSpread.reversalMode}.label`)}
                </Text>
              </GlassPanel>
            ) : <View style={styles.reversalSection}>
              <SectionLabel title={t('draw.prepare.reversalTitle')} description={t('draw.prepare.reversalDescription')} />
              {FREE_TABLE_REVERSAL_OPTIONS.map((option) => {
                const selected = reversalMode === option.value;
                return (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    key={option.value}
                    onPress={() => setReversalMode(option.value)}
                    style={({ pressed }) => [
                      styles.reversalOption,
                      selected ? styles.reversalOptionSelected : null,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <View style={styles.reversalOptionHeader}>
                      <Text variant="subtitle">{t(`draw.reversalOptions.${option.value}.label`)}</Text>
                      {selected ? <Text variant="muted">{t('draw.prepare.selected')}</Text> : null}
                    </View>
                    <Text variant="muted">{t(`draw.reversalOptions.${option.value}.description`)}</Text>
                  </Pressable>
                );
              })}
            </View>}
            <Button
              label={t(busy ? 'draw.prepare.preparing' : 'draw.prepare.enter')}
              disabled={busy}
              loading={busy}
              onPress={() => void start()}
            />
          </>
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </MysticScreen>
    );
  const ritual = ritualState(session);
  const remainingDeck = session.configuration.hiddenDeckCardIds
    ? remainingHiddenDeck(session)
    : tarotCards
        .map((card) => card.id)
        .filter((id) => !session.cards.some((card) => card.tarotCardId === id));
  const maximumCards =
    customSpreadCardLimit(session.configuration) ??
    (session.configuration.spreadId === 'single-card'
      ? 1
      : session.configuration.spreadId === 'three-cards'
        ? 3
        : Number.POSITIVE_INFINITY);
  const canSelectMore = session.cards.length < maximumCards;
  const hasUnrevealedCards = ritual.revealedPositionIndexes.length < session.cards.length;
  const canFinish =
    session.configuration.spreadId === 'free-table' &&
    !session.configuration.customSpreadSnapshot
      ? session.cards.length > 0
      : session.cards.length === maximumCards;
  const canBeginReflection = canFinish && ritual.stage === 'reflection';
  const positionTitle = (index: number) =>
    customSpreadPosition(session.configuration.customSpreadSnapshot, index)?.title ??
    (session.configuration.spreadId === 'free-table'
      ? readingCopyGenericCard(index + 1, language)
      : readingCopyPosition(
          spreadRepository.getSpread(session.configuration.spreadId)?.positions[index]?.id ?? '',
          null,
          null,
          language,
        ).name ?? readingCopyGenericCard(index + 1, language));
  const spread = spreadRepository.getSpread(session.configuration.spreadId);
  const customSnapshot = session.configuration.customSpreadSnapshot;
  const copyInput: BuildReadingCopyTextInput = {
    language,
    question: session.configuration.questionText,
    spreadType: customSnapshot ? 'custom' : readingCopySpreadType(session.configuration.spreadId),
    spreadName:
      customSnapshot?.name ??
      readingCopySpreadName(session.configuration.spreadId, language) ??
      spread?.name ??
      readingCopySpreadName('custom', language),
    spreadDescription: customSnapshot?.description,
    orientationMode: session.configuration.reversalMode,
    cards: session.cards.map((card) => {
      const positionIndex = card.positionIndex;
      const spreadPosition =
        customSpreadPosition(customSnapshot, positionIndex) ??
        spread?.positions.find((position) => position.id === card.spreadPositionId) ??
        spread?.positions[positionIndex];
      const storedPositionName = card.positionSnapshot?.trim();
      const isGeneratedFreePosition =
        session.configuration.spreadId === 'free-table' &&
        (storedPositionName === `Card ${positionIndex + 1}` ||
          storedPositionName === `第${positionIndex + 1}张`);
      const position = readingCopyPosition(
        customSnapshot ? '' : card.spreadPositionId,
        isGeneratedFreePosition ? null : storedPositionName || spreadPosition?.title,
        spreadPosition?.description,
        language,
      );
      return {
        cardName: cardsById.has(card.tarotCardId)
          ? readingCopyCardName(cardsById.get(card.tarotCardId)!, language)
          : '',
        orientation: card.orientation,
        reversalVariant: card.reversalVariant,
        positionName: position.name,
        positionDescription: position.description,
        interpretation: ritual.cardNotes?.[card.id] ?? null,
        order: positionIndex + 1,
      };
    }),
  };
  const requiredCopyCardCount =
    customSpreadCardLimit(session.configuration) ??
    (session.configuration.spreadId === 'single-card'
      ? 1
      : session.configuration.spreadId === 'three-cards'
        ? 3
        : session.cards.length);
  const canCopy = canCopyRevealedReading(
    copyInput,
    ritual.revealedPositionIndexes.map((index) => index + 1),
    requiredCopyCardCount,
  );
  const copyFeedback = readingCopyFeedback(language);
  const showCopyNotice = (message: string) => {
    setCopyNotice(message);
    if (copyNoticeTimer.current) clearTimeout(copyNoticeTimer.current);
    copyNoticeTimer.current = setTimeout(() => setCopyNotice(null), 2600);
  };
  const copyCurrentReading = async (kind: 'plain' | 'ai') => {
    if (!canCopy) {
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
  const focused = session.cards.find((card) => card.id === focusedId) ?? null;
  const tableState = tableStateForSession(session);
  const dragZIndex = nextTableZIndex(tableState);
  const hasPresetPlacements =
    session.configuration.spreadId === 'single-card' ||
    session.configuration.spreadId === 'three-cards' ||
    customSnapshot !== undefined;
  return (
    <SafeAreaView style={styles.tableScreen}>
      <View style={styles.questionArea}>
        <Text variant="title" style={styles.question}>
          {session.configuration.questionText}
        </Text>
        <RevealProgress
          inverted
          revealed={ritual.revealedPositionIndexes.length}
          total={session.cards.length}
        />
      </View>
      <TarotTableSurface
        empty={session.cards.length === 0}
        emptyMessage={hasPresetPlacements ? null : undefined}
        key={session.id}
        onLayout={(event) => setTableBounds(event.nativeEvent.layout)}
        onViewportChange={(viewport) => {
          tableViewportRef.current = viewport;
        }}
        onWindowBoundsChange={setWindowTableBounds}
      >
        {customSnapshot && tableBounds.width > 0 && tableBounds.height > 0 ? (
          <CustomSpreadPlacementGuides
            occupiedCount={session.cards.length}
            positions={customSnapshot.positions}
            tableBounds={tableBounds}
          />
        ) : hasPresetPlacements && tableBounds.width > 0 && tableBounds.height > 0 ? (
          <SpreadPlacementGuides
            cardBounds={{ width: CARD_TABLE_WIDTH, height: CARD_TABLE_HEIGHT }}
            occupiedCount={session.cards.length}
            spreadId={session.configuration.spreadId}
            tableBounds={tableBounds}
          />
        ) : null}
        {session.cards.map((card, index) => {
          const revealed = ritual.revealedPositionIndexes.includes(index);
          const tarotCard = cardsById.get(card.tarotCardId);
          const cardName = tarotCard
            ? readingCopyCardName(tarotCard, language)
            : readingCopyGenericCard(index + 1, language);
          const placement = tableState.placementsByCardId[tablePlacementKey(card)];
          const customPosition = customSpreadPosition(customSnapshot, index);
          const cardBounds = cardBoundsForPosition(customPosition?.orientation ?? 'portrait', {
            width: CARD_TABLE_WIDTH,
            height: CARD_TABLE_HEIGHT,
          });
          if (!placement) return null;
          return (
            <DraggableTableCard
              accessibilityLabel={
                revealed
                  ? t('draw.table.revealedCardAccessibility', {
                      card: cardName,
                      orientation: reversalAccessibilityLabel(
                        card.orientation,
                        card.reversalVariant,
                        language,
                      ),
                    })
                  : t('draw.table.hiddenCardAccessibility')
              }
              cardBounds={cardBounds}
              disabled={tableBounds.width === 0 || tableBounds.height === 0}
              dragZIndex={dragZIndex}
              key={card.id}
              onDragEnd={(nextPlacement) =>
                persist(updateTablePlacement(session, card.id, nextPlacement))
              }
              onTap={() => (revealed ? setFocusedId(card.id) : persist(revealCard(session, index)))}
              placement={placement}
              tableBounds={tableBounds}
            >
              <OrientedTableCardFrame orientation={customPosition?.orientation ?? 'portrait'}>
                <RevealCard
                  revealed={revealed}
                  label={positionTitle(index)}
                  cardId={card.tarotCardId}
                  name={cardName}
                  orientation={card.orientation}
                  reversalVariant={card.reversalVariant}
                />
              </OrientedTableCardFrame>
            </DraggableTableCard>
          );
        })}
      </TarotTableSurface>
      {canSelectMore ? (
        <TableEdge
          cardIds={remainingDeck}
          onDrop={(tarotCardId, point) => {
            if (!windowTableBounds) return;
            const unscaledPoint = pointInUnscaledTable(
              point,
              windowTableBounds,
              tableViewportRef.current,
            );
            const nextPosition = customSpreadPosition(customSnapshot, session.cards.length);
            const placement = customSnapshot
              ? customSpreadInitialPlacement(customSnapshot, session.cards.length)
              : placementFromWindowDrop(
                  unscaledPoint,
                  windowTableBounds,
                  cardBoundsForPosition(nextPosition?.orientation ?? 'portrait', {
                    width: CARD_TABLE_WIDTH,
                    height: CARD_TABLE_HEIGHT,
                  }),
                  dragZIndex,
                );
            if (placement) selectFromDeck(tarotCardId, placement);
          }}
          onSelect={selectFromDeck}
        />
      ) : (
        <View style={styles.closedDeckEdge}>
          <Text style={styles.tableMessage}>{t('draw.table.allCardsSelected')}</Text>
        </View>
      )}
      <DrawToolbar
        disabled={false}
        canCopy={canCopy}
        canRevealAll={hasUnrevealedCards}
        onCopy={() => void copyCurrentReading('plain')}
        onAICopy={() => void copyCurrentReading('ai')}
        onRevealAll={hasUnrevealedCards ? () => persist(revealAllCards(session)) : undefined}
      />
      {canBeginReflection ? (
        <View style={styles.reflectionAction}>
          <Button
            label={t('draw.table.beginReflection')}
            onPress={() => {
              setActiveDrawSession(session);
              router.push({ pathname: '/readings/new', params: { drawSessionId: session.id } });
            }}
          />
        </View>
      ) : null}
      {focused ? (
        <FocusCardModal
          visible
          title={positionTitle(focused.positionIndex)}
          cardId={focused.tarotCardId}
          name={
            cardsById.has(focused.tarotCardId)
              ? readingCopyCardName(cardsById.get(focused.tarotCardId)!, language)
              : readingCopyGenericCard(focused.positionIndex + 1, language)
          }
          secondaryName={
            language === 'en'
              ? cardsById.get(focused.tarotCardId)?.name_zh
              : cardsById.get(focused.tarotCardId)?.name_en
          }
          orientation={focused.orientation}
          reversalVariant={focused.reversalVariant}
          note={ritual.cardNotes?.[focused.id] ?? ''}
          onNoteChange={(note) => persist(setCardNote(session, focused.id, note))}
          onDismiss={() => setFocusedId(null)}
        />
      ) : null}
      {error ? <Text style={styles.tableError}>{error}</Text> : null}
      {copyNotice ? (
        <View
          accessibilityLiveRegion="polite"
          pointerEvents="none"
          style={[
            styles.copyToast,
            {
              backgroundColor: theme.colors.glassElevated,
              borderColor: theme.colors.glassBorder,
              borderRadius: theme.radii.pill,
            },
          ]}
        >
          <Text variant="caption" style={styles.copyToastText}>
            {copyNotice}
          </Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

export default function DrawModeSelectionScreen() {
  return <DrawScreen />;
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    choiceCard: {
      gap: theme.spacing.sm,
    },
    error: { color: theme.colors.danger },
    input: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: theme.borders.hairline,
      color: theme.colors.textPrimary,
      fontSize: theme.typography.body,
      lineHeight: 25,
      minHeight: 120,
      padding: theme.spacing.md,
      textAlignVertical: 'top',
    },
    panel: { gap: theme.spacing.md },
    pressed: { opacity: theme.opacity.pressed },
    reversalOption: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: theme.borders.hairline,
      gap: theme.spacing.xs,
      padding: theme.spacing.md,
    },
    reversalOptionHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    reversalOptionSelected: {
      backgroundColor: theme.colors.glassElevated,
      borderColor: theme.colors.primarySoft,
      borderWidth: 2,
    },
    reversalSection: { gap: theme.spacing.sm },
    secondaryActions: {
      borderTopColor: theme.colors.divider,
      borderTopWidth: 1,
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
      paddingTop: theme.spacing.lg,
    },
    closedDeckEdge: {
      alignItems: 'center',
      backgroundColor: theme.colors.backgroundDeep,
      borderTopColor: theme.colors.glassBorder,
      borderTopWidth: 1,
      gap: theme.spacing.sm,
      justifyContent: 'center',
      minHeight: 72,
      padding: theme.spacing.md,
    },
    copyToast: {
      alignSelf: 'center',
      borderWidth: 1,
      bottom: 78,
      maxWidth: '90%',
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      position: 'absolute',
      zIndex: 30,
    },
    copyToastText: {
      color: theme.colors.textPrimary,
      textAlign: 'center',
    },
    question: {
      color: theme.colors.textPrimary,
      fontSize: theme.typography.cardTitle,
      lineHeight: 24,
      textAlign: 'center',
    },
    questionArea: {
      alignItems: 'center',
      gap: 0,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    reflectionAction: {
      alignItems: 'center',
      backgroundColor: theme.colors.backgroundDeep,
      paddingBottom: theme.spacing.sm,
    },
    tableError: {
      backgroundColor: theme.colors.backgroundDeep,
      color: theme.colors.danger,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      textAlign: 'center',
    },
    tableMessage: { color: theme.colors.textSecondary, textAlign: 'center' },
    tableScreen: {
      backgroundColor: theme.colors.backgroundDeep,
      flex: 1,
      paddingHorizontal: 2,
      paddingTop: 0,
    },
  });
}
