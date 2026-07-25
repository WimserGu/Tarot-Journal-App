import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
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
  const { i18n } = useTranslation();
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
  const modeTitle = mode === 'single' ? '单张牌阵' : mode === 'three' ? '三张牌阵' : mode === 'custom' ? (customSpread?.name ?? '自定义牌阵') : '自由牌桌';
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
      '已有抽牌草稿',
      '一次只能保留一个抽牌草稿。你可以继续现有草稿，或删除后开始新的模式。',
      [
        { text: '取消', style: 'cancel' },
        { text: '继续现有草稿', onPress: () => router.push(draftRoute as never) },
        {
          text: '删除并开始',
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
  useEffect(() => {
    void drawSessionRepository
      .getActiveDraft()
      .then(setDraft)
      .catch(() => setError('Unable to restore table.'));
  }, []);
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
          setError('Unable to save the table; the current view remains available.');
        }
      });
  };
  const start = async () => {
    if (!question.trim() || busy) {
      setError('Enter a question first.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'custom' && !customSpread) {
        setError('牌阵数据不完整，请重新编辑后保存。');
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
      setError('Unable to start the table.');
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
          eyebrow="即时抽牌"
          title="选择抽牌方式"
          subtitle="选择适合此刻的节奏。只有主动选择后，才会进入对应流程。"
        />
        <GlassPanel style={styles.choiceCard} variant="elevated">
          <Text variant="subtitle">自由牌桌</Text>
          <Text variant="muted">不预设数量和位置，从底部牌河自由选择并决定何时结束。</Text>
          <Button
            label={draftMode === 'free-table' ? '继续' : '开始'}
            onPress={() => chooseMode('/draw/table')}
          />
        </GlassPanel>
        <GlassPanel style={styles.choiceCard}>
          <Text variant="subtitle">单张牌阵</Text>
          <Text variant="muted">聚焦一个问题，记录当下最核心的讯息。</Text>
          <Button
            label={draftMode === 'single-card' ? '继续' : '开始'}
            onPress={() => chooseMode('/draw/single')}
          />
        </GlassPanel>
        <GlassPanel style={styles.choiceCard}>
          <Text variant="subtitle">三张牌阵</Text>
          <Text variant="muted">通过三张牌之间的联系，观察事件的发展与能量流动。</Text>
          <Button
            label={draftMode === 'three-cards' ? '继续' : '开始'}
            onPress={() => chooseMode('/draw/three-card')}
          />
        </GlassPanel>
        <GlassPanel style={styles.choiceCard} variant="subtle">
          <Text variant="subtitle">自定义牌阵</Text>
          <Text variant="muted">自由创建属于你的牌阵，为不同的问题设计不同的观察方式。</Text>
          <Button label="选择牌阵" onPress={() => router.push('/draw/custom')} />
        </GlassPanel>
        <View style={styles.secondaryActions}>
          <SectionLabel title="其他" description="查看过往抽牌与尚未完成的草稿。" />
          <Button
            label="抽牌历史"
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
        <MysticHeader title="自定义牌阵" subtitle="这个牌阵已删除、不可访问或数据不完整。" onBack={() => router.back()} />
        <Button label="返回牌阵列表" onPress={() => router.replace('/draw/custom')} />
      </MysticScreen>
    );
  }
  if (!session)
    return (
      <MysticScreen scroll maxWidth={760}>
        <MysticHeader
          eyebrow={modeTitle}
          title="此刻，你想探索什么？"
          subtitle="先把注意力放在问题上，再进入牌桌。"
          onBack={() => router.back()}
        />
        {draft ? (
          <GlassPanel style={styles.panel} variant="elevated">
            <Text variant="eyebrow">未完成的牌桌</Text>
            <Text>{draft.configuration.questionText ?? 'Untitled question'}</Text>
            <Button
              label={draftMatchesCurrentMode ? '继续当前牌桌' : '继续已有草稿'}
              onPress={() => {
                if (draftMatchesCurrentMode) {
                  sessionRef.current = draft;
                  setSession(draft);
                  setActiveDrawSession(draft);
                  setDraft(null);
                } else {
                  router.push(draftRoute as never);
                }
              }}
            />
            <Button
              label="Discard draft"
              variant="destructive"
              onPress={() => void drawSessionRepository.delete(draft.id).then(() => setDraft(null))}
            />
          </GlassPanel>
        ) : (
          <>
            <GlassPanel variant="elevated">
              <SectionLabel title="问题" description="可以是一句话，也可以是一段此刻的心情。" />
              <TextInput
                accessibilityLabel="Question"
                value={question}
                onChangeText={setQuestion}
                multiline
                placeholder="写下你想探索的问题"
                placeholderTextColor={theme.colors.textMuted}
                style={styles.input}
              />
            </GlassPanel>
            {customSpread ? (
              <GlassPanel variant="subtle">
                <SectionLabel title="牌阵设置" description="本次抽牌沿用模板保存的牌组和正逆位规则。" />
                <Text variant="muted">
                  {customSpread.cardCount} 张牌 · {customSpread.deckMode === 'full' ? '全套牌' : customSpread.deckMode === 'major' ? '仅大阿卡那' : '仅小阿卡那'} · {customSpread.reversalMode === 'disabled' ? '仅正位' : customSpread.reversalMode === 'standard' ? '正常逆位' : '双逆位'}
                </Text>
              </GlassPanel>
            ) : <View style={styles.reversalSection}>
              <SectionLabel title="逆位设置" description="选择本次抽牌使用的方向规则。" />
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
                      <Text variant="subtitle">{option.label}</Text>
                      {selected ? <Text variant="muted">已选择</Text> : null}
                    </View>
                    <Text variant="muted">{option.description}</Text>
                  </Pressable>
                );
              })}
            </View>}
            <Button
              label={busy ? '正在准备牌桌…' : '进入牌桌'}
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
                  ? `${cardName}，${reversalAccessibilityLabel(card.orientation, card.reversalVariant)}，双击查看详情`
                  : '桌面上的未揭示牌，双击揭示'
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
          <Text style={styles.tableMessage}>此牌阵的牌已全部选完，你仍可按任意顺序揭示。</Text>
          {ritual.revealedPositionIndexes.length < session.cards.length ? (
            <Button label="一键揭开" onPress={() => persist(revealAllCards(session))} />
          ) : null}
        </View>
      )}
      <DrawToolbar
        disabled={false}
        canCopy={canCopy}
        onCopy={() => void copyCurrentReading('plain')}
        onAICopy={() => void copyCurrentReading('ai')}
      />
      {canBeginReflection ? (
        <View style={styles.reflectionAction}>
          <Button
            label="Begin Reflection"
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
          englishName={cardsById.get(focused.tarotCardId)?.name_en}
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
