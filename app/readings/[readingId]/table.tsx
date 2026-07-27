import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  EmptyMysticState,
  GlassPanel,
  MoonButton,
  MysticHeader,
  MysticScreen,
  MysticText,
} from '@/components/mystic';
import { DraggableTableCard } from '@/features/draw/components/DraggableTableCard';
import { RECORD_TEXT_MAX_LENGTH } from '@/domain/recordText';
import { TarotTableSurface } from '@/features/draw/components/TarotTableSurface';
import type { TableBounds } from '@/features/draw/tablePlacement';
import {
  readingCopyCardName,
  readingCopyGenericCard,
} from '@/features/draw/copyReadingPrompt';
import {
  ReadingReviewTableCard,
  readingReviewCardBounds,
} from '@/features/readings/components/ReadingReviewTableCard';
import {
  buildReadingReviewTableState,
  moveReadingReviewCard,
  originalDrawSessionId,
  toggleReadingReviewCardInspection,
  type ReadingReviewTableState,
} from '@/features/readings/readingReviewTable';
import { useReadingDetail } from '@/features/readings/useReadings';
import {
  drawSessionRepository,
  readingRepository,
} from '@/repositories/repositoryFactory';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function ReadingTableScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const styles = useMemo(() => createStyles(theme), [theme]);
  const params = useLocalSearchParams<{ readingId?: string | string[] }>();
  const readingId = firstRouteParam(params.readingId);
  const {
    data: detail,
    error_message: errorMessage,
    is_loading: readingLoading,
    reload,
  } = useReadingDetail(readingId);
  const [initialState, setInitialState] = useState<ReadingReviewTableState | null>(null);
  const [tableState, setTableState] = useState<ReadingReviewTableState | null>(null);
  const [sourceLoading, setSourceLoading] = useState(false);
  const [tableBounds, setTableBounds] = useState<TableBounds>({ width: 0, height: 0 });
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [interpretationDraft, setInterpretationDraft] = useState('');
  const [interpretationError, setInterpretationError] = useState<string | null>(null);
  const [interpretationSaved, setInterpretationSaved] = useState(false);
  const [savingInterpretation, setSavingInterpretation] = useState(false);
  const loadedTableReadingId = useRef<string | null>(null);

  useEffect(() => {
    if (!detail) {
      loadedTableReadingId.current = null;
      setInitialState(null);
      setTableState(null);
      return;
    }
    const localizedReadingKey = `${detail.reading.id}:${language}`;
    if (loadedTableReadingId.current === localizedReadingKey) return;
    loadedTableReadingId.current = localizedReadingKey;
    let active = true;
    const sessionId = originalDrawSessionId(detail);
    setSourceLoading(true);
    void (sessionId ? drawSessionRepository.get(sessionId) : Promise.resolve(null))
      .catch(() => null)
      .then((sourceSession) => {
        if (!active) return;
        const nextState = buildReadingReviewTableState(detail, sourceSession, language);
        setInitialState(nextState);
        setTableState(nextState);
      })
      .finally(() => {
        if (active) setSourceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [detail, language]);

  useEffect(() => {
    setInterpretationDraft(detail?.reading.interpretation ?? '');
    setInterpretationError(null);
  }, [detail?.reading.id, detail?.reading.interpretation]);

  useEffect(() => {
    if (!initialState || initialState.cards.length === 0) return;
    setShowHint(true);
    const timer = setTimeout(() => setShowHint(false), 2600);
    return () => clearTimeout(timer);
  }, [initialState]);

  if (
    (readingLoading && detail === null) ||
    sourceLoading ||
    (detail !== null && tableState === null)
  ) {
    return (
      <MysticScreen>
        <EmptyMysticState
          description={t('readingTable.loading.description')}
          title={t('readingTable.loading.title')}
        />
      </MysticScreen>
    );
  }

  if (errorMessage) {
    return (
      <MysticScreen>
        <MysticHeader onBack={() => router.back()} title={t('readingTable.loadError.header')} />
        <EmptyMysticState
          actionLabel={t('readingTable.loadError.retry')}
          description={errorMessage}
          onAction={() => void reload()}
          title={t('readingTable.loadError.title')}
        />
      </MysticScreen>
    );
  }

  if (!detail || !tableState || !initialState) {
    return (
      <MysticScreen>
        <MysticHeader onBack={() => router.back()} title={t('readingTable.missing.header')} />
        <EmptyMysticState
          actionLabel={t('readingTable.missing.back')}
          description={t('readingTable.missing.description')}
          onAction={() => router.back()}
          title={t('readingTable.missing.title')}
        />
      </MysticScreen>
    );
  }

  if (tableState.cards.length === 0) {
    return (
      <MysticScreen>
        <MysticHeader onBack={() => router.back()} title={t('readingTable.empty.header')} />
        <EmptyMysticState
          actionLabel={t('readingTable.missing.back')}
          description={t('readingTable.empty.description')}
          onAction={() => router.back()}
          title={t('readingTable.empty.title')}
        />
      </MysticScreen>
    );
  }

  const highestZIndex =
    Math.max(0, ...Object.values(tableState.placementsByCardId).map((item) => item.zIndex)) + 1;
  const compactCards = tableState.cards.length > 1;
  const savedInterpretation = detail.reading.interpretation ?? '';
  const normalizedInterpretationDraft = interpretationDraft.trim();
  const interpretationChanged = normalizedInterpretationDraft !== savedInterpretation;
  const cardReflections = detail.cards.filter(
    ({ reading_card: card }) => card.interpretation?.trim(),
  );
  const saveInterpretation = async () => {
    if (!readingId || savingInterpretation || !interpretationChanged) return;
    setSavingInterpretation(true);
    setInterpretationError(null);
    setInterpretationSaved(false);
    try {
      const updated = await readingRepository.updateReadingInterpretation(
        readingId,
        interpretationDraft,
      );
      setInterpretationDraft(updated.interpretation ?? '');
      setInterpretationSaved(true);
    } catch (error) {
      setInterpretationError(
        error instanceof Error ? error.message : t('readingDetail.errors.save'),
      );
    } finally {
      setSavingInterpretation(false);
    }
  };

  return (
    <MysticScreen maxWidth={1100} topGlow={false}>
      <View style={styles.screenContent}>
        <View style={styles.header}>
          <Pressable
            accessibilityLabel={t('readingTable.backAccessibility')}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.iconButton,
              pressed ? styles.iconButtonPressed : null,
            ]}
          >
            <Ionicons color={theme.icons.primary} name="arrow-back" size={20} />
          </Pressable>
          <View style={styles.headerText}>
            <MysticText style={styles.title}>{t('readingTable.title')}</MysticText>
            <MysticText variant="caption">
              {t('readingTable.subtitle')}
            </MysticText>
          </View>
        </View>

        <View style={styles.context}>
          <MysticText numberOfLines={1} style={styles.question}>
            {detail.question_text}
          </MysticText>
          <MysticText variant="caption">
            {t('readingTable.cardCount', {
              count: tableState.cards.length,
              reversal: t(`draw.reversalOptions.${tableState.reversalMode}.label`),
            })}
          </MysticText>
          <MysticText style={styles.temporaryNote} variant="caption">
            {t('readingTable.observationOnly')}
          </MysticText>
        </View>

        <View style={styles.tableArea}>
          <TarotTableSurface
            empty={false}
            immersive
            onLayout={(event) => setTableBounds(event.nativeEvent.layout)}
          >
            {tableState.cards.map((card) => {
              const placement = tableState.placementsByCardId[card.id];
              const cardBounds = readingReviewCardBounds(
                tableState.cards.length,
                card.layoutOrientation,
              );
              if (!placement) return null;
              return (
                <DraggableTableCard
                  accessibilityLabel={t('readingTable.dragAccessibility', {
                    position: card.positionName,
                    card: card.cardName,
                  })}
                  cardBounds={cardBounds}
                  disabled={tableBounds.width === 0 || tableBounds.height === 0}
                  dragZIndex={highestZIndex}
                  key={card.id}
                  onDragEnd={(nextPlacement) =>
                    setTableState((current) =>
                      current ? moveReadingReviewCard(current, card.id, nextPlacement) : current,
                    )
                  }
                  placement={placement}
                  tableBounds={tableBounds}
                >
                  <ReadingReviewTableCard
                    card={card}
                    compact={compactCards}
                    fullyReversed={Boolean(tableState.fullyReversedByCardId[card.id])}
                    onToggleFullReversal={() =>
                      setTableState((current) =>
                        current
                          ? toggleReadingReviewCardInspection(current, card.id)
                          : current,
                      )
                    }
                  />
                </DraggableTableCard>
              );
            })}
          </TarotTableSurface>

          {showHint ? (
            <View pointerEvents="none" style={styles.hint}>
              <Ionicons color={theme.colors.moonlight} name="hand-left-outline" size={18} />
              <MysticText variant="caption">{t('readingTable.hint')}</MysticText>
            </View>
          ) : null}

          <GlassPanel style={styles.reflectionDrawer} variant="subtle">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: reflectionOpen }}
              onPress={() => setReflectionOpen((current) => !current)}
              style={styles.reflectionHandle}
            >
              <View style={styles.reflectionTitle}>
                <Ionicons color={theme.icons.secondary} name="journal-outline" size={18} />
                <MysticText style={styles.reflectionLabel}>
                  {t('readingTable.reflection')}
                </MysticText>
              </View>
              <Ionicons
                color={theme.icons.secondary}
                name={reflectionOpen ? 'chevron-down' : 'chevron-up'}
                size={18}
              />
            </Pressable>
            {reflectionOpen ? (
              <ScrollView
                contentContainerStyle={styles.reflectionContent}
                nestedScrollEnabled
                style={styles.reflectionScroll}
              >
                <View style={styles.interpretationHeader}>
                  <MysticText variant="caption">
                    {t('readingTable.overallInterpretation')}
                  </MysticText>
                  <MysticText variant="muted">
                    {interpretationDraft.length}/{RECORD_TEXT_MAX_LENGTH}
                  </MysticText>
                </View>
                <TextInput
                  accessibilityLabel={t('readingTable.editOverallAccessibility')}
                  maxLength={RECORD_TEXT_MAX_LENGTH}
                  multiline
                  onChangeText={(value) => {
                    setInterpretationDraft(value);
                    setInterpretationError(null);
                    setInterpretationSaved(false);
                  }}
                  placeholder={t('readingTable.overallPlaceholder')}
                  placeholderTextColor={theme.colors.textMuted}
                  scrollEnabled
                  style={styles.interpretationInput}
                  textAlignVertical="top"
                  value={interpretationDraft}
                />
                <View style={styles.interpretationActions}>
                  <View style={styles.interpretationFeedback}>
                    {interpretationError ? (
                      <MysticText style={styles.interpretationError} variant="caption">
                        {interpretationError}
                      </MysticText>
                    ) : interpretationSaved ? (
                      <MysticText style={styles.interpretationSuccess} variant="caption">
                        {t('readingTable.savedOverall')}
                      </MysticText>
                    ) : null}
                  </View>
                  <MoonButton
                    disabled={!interpretationChanged}
                    label={t('readingTable.saveInterpretation')}
                    loading={savingInterpretation}
                    onPress={() => void saveInterpretation()}
                    style={styles.saveInterpretationButton}
                  />
                </View>
                {cardReflections.map(({ reading_card: card, tarot_card: tarotCard }) => (
                  <View key={card.id} style={styles.cardReflection}>
                    <MysticText style={styles.reflectionCardName} variant="caption">
                      {tarotCard
                        ? readingCopyCardName(tarotCard, language)
                        : card.position_name ??
                          readingCopyGenericCard(card.position_order, language)}
                    </MysticText>
                    <MysticText>{card.interpretation}</MysticText>
                  </View>
                ))}
                {detail.reading.reality_feedback ? (
                  <>
                    <MysticText variant="caption">
                      {t('readingTable.laterReflection')}
                    </MysticText>
                    <MysticText>{detail.reading.reality_feedback}</MysticText>
                  </>
                ) : null}
              </ScrollView>
            ) : null}
          </GlassPanel>
        </View>
      </View>
    </MysticScreen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    cardReflection: {
      gap: 2,
    },
    context: {
      gap: 2,
      paddingHorizontal: 2,
    },
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: theme.spacing.sm,
      minHeight: 42,
    },
    headerText: {
      flex: 1,
      gap: 1,
    },
    hint: {
      alignItems: 'center',
      alignSelf: 'center',
      backgroundColor: theme.colors.overlay,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      flexDirection: 'row',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      position: 'absolute',
      top: theme.spacing.md,
    },
    iconButton: {
      alignItems: 'center',
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      height: 40,
      justifyContent: 'center',
      width: 40,
    },
    iconButtonPressed: {
      opacity: theme.opacity.pressed,
    },
    interpretationActions: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: theme.spacing.sm,
      justifyContent: 'space-between',
    },
    interpretationError: {
      color: theme.colors.danger,
    },
    interpretationFeedback: {
      flex: 1,
    },
    interpretationHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    interpretationInput: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: theme.borders.hairline,
      color: theme.colors.textPrimary,
      fontSize: theme.typography.body,
      lineHeight: 22,
      minHeight: 104,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
    },
    interpretationSuccess: {
      color: theme.colors.success,
    },
    question: {
      fontWeight: '600',
    },
    reflectionCardName: {
      color: theme.colors.warm,
      fontWeight: '700',
    },
    reflectionContent: {
      gap: theme.spacing.xs,
      paddingBottom: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
    },
    reflectionDrawer: {
      bottom: theme.spacing.sm,
      gap: theme.spacing.xs,
      left: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      position: 'absolute',
      right: theme.spacing.sm,
    },
    reflectionHandle: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      minHeight: 38,
    },
    reflectionLabel: {
      fontWeight: '700',
    },
    reflectionScroll: {
      maxHeight: 320,
    },
    reflectionTitle: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: theme.spacing.xs,
    },
    screenContent: {
      flex: 1,
      gap: theme.spacing.sm,
      position: 'relative',
    },
    tableArea: {
      flex: 1,
      minHeight: 480,
      position: 'relative',
    },
    temporaryNote: {
      color: theme.colors.warm,
    },
    saveInterpretationButton: {
      minHeight: 40,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    title: {
      fontSize: theme.typography.sectionTitle,
      fontWeight: '700',
      lineHeight: 25,
    },
  });
}
