import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  MoonButton as Button,
  MysticHeader,
  MysticScreen,
  MysticText as Text,
} from '@/components/mystic';
import {
  addCard,
  deleteCard,
  editCandidate,
  editCard,
  moveCard,
} from '@/features/import/candidateEditor';
import {
  importReviewedReadings,
  type BatchImportResult,
} from '@/features/import/importCoordinator';
import {
  importAiPrompt,
  importSample,
  parseImportText,
  type ImportParseResult,
} from '@/features/import/importParser';
import { importUnsavedChangesGuardCopyForLanguage } from '@/features/import/importUiCopy';
import { shouldScrollAfterImportPaste } from '@/features/import/importScrollBehavior';
import {
  createOrReuseImportTopic,
  findExactImportTopic,
  type ImportTopicChoice,
} from '@/features/import/importTopics';
import { tarotCards } from '@/domain/tarotCards';
import type { QuestionTag } from '@/domain/types';
import { readingRepository, topicRepository } from '@/repositories/repositoryFactory';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { useUnsavedChangesGuard } from '@/features/readings/useUnsavedChangesGuard';
import { readingCopyCardName } from '@/features/draw/copyReadingPrompt';
import { normalizeLanguage } from '@/i18n/languagePreference';

export default function ImportScreen() {
  const { t, i18n } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const { theme } = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useRouter();
  const [raw, setRaw] = useState('');
  const [preview, setPreview] = useState<ImportParseResult | null>(null);
  const [topics, setTopics] = useState<ImportTopicChoice[]>([]);
  const [topicIds, setTopicIds] = useState(new Map<string, string>());
  const [questionTags, setQuestionTags] = useState<QuestionTag[]>([]);
  const [questionTagIds, setQuestionTagIds] = useState(new Map<string, string>());
  const [open, setOpen] = useState(new Set<string>());
  const [result, setResult] = useState<BatchImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [creatingTopic, setCreatingTopic] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const parseButtonY = useRef(0);
  const pendingPasteScroll = useRef(false);
  useUnsavedChangesGuard(
    raw.length > 0 || preview !== null || Boolean(result?.failed.length),
    importUnsavedChangesGuardCopyForLanguage(language),
  );
  const loadTopics = () =>
    void readingRepository.getReadingFormContext().then((c) => {
      setTopics(c.topics.map((t) => ({ id: t.id, title: t.title })));
      setQuestionTags(c.question_tags);
    });
  useEffect(loadTopics, []);
  const parse = () => {
    const next = parseImportText(raw, language);
    setPreview(next);
    const selected = new Map<string, string>();
    next.readings.forEach((c) => {
      const found = findExactImportTopic(c.topicText, topics);
      if (found) selected.set(c.importId, found.id);
    });
    setTopicIds(selected);
    setQuestionTagIds(new Map());
    setResult(null);
  };
  const change = (
    id: string,
    fn: (
      c: NonNullable<ImportParseResult>['readings'][number],
    ) => NonNullable<ImportParseResult>['readings'][number],
  ) =>
    setPreview((p) =>
      p ? { ...p, readings: p.readings.map((c) => (c.importId === id ? fn(c) : c)) } : p,
    );
  const submit = async (onlyFailed = false) => {
    if (!preview) return;
    setBusy(true);
    const failed = new Set(result?.failed.map((x) => x.importId));
    const selected = onlyFailed
      ? preview.readings.filter((c) => failed.has(c.importId))
      : preview.readings;
    const next = await importReviewedReadings({
      candidates: selected,
      topicIds,
      questionTagIds,
      topics: [] as never,
      repository: readingRepository,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      alreadySucceeded: new Set(result?.succeeded.map((x) => x.importId)),
      messages: {
        alreadyInProgress: t('importAssistant.errors.alreadyInProgress'),
        alreadyImported: t('importAssistant.errors.alreadyImported'),
        questionRequired: t('importAssistant.errors.questionRequired'),
        dateRequired: t('importAssistant.errors.dateRequired'),
        topicRequired: t('importAssistant.errors.topicRequired'),
        cardsNeedCorrection: t('importAssistant.errors.cardsNeedCorrection'),
        importFailed: t('importAssistant.errors.importFailed'),
      },
    });
    setResult((old) =>
      old
        ? {
            succeeded: [...old.succeeded, ...next.succeeded],
            failed: next.failed,
            skipped: [...old.skipped, ...next.skipped],
          }
        : next,
    );
    setBusy(false);
  };
  const reset = () =>
    Alert.alert(t('importAssistant.resetTitle'), t('importAssistant.resetMessage'), [
      { text: t('common.cancel') },
      {
        text: t('common.reset'),
        style: 'destructive',
        onPress: () => {
          setRaw('');
          setPreview(null);
          setTopicIds(new Map());
          setQuestionTagIds(new Map());
          setResult(null);
          setOpen(new Set());
        },
      },
    ]);
  const copy = async (value: string, label: string) => {
    try {
      await Clipboard.setStringAsync(value);
      setNotice(t('importAssistant.copied', { label }));
    } catch {
      setNotice(t('importAssistant.copyError'));
    }
  };
  const scrollToParseButton = () => {
    if (!pendingPasteScroll.current) return;
    pendingPasteScroll.current = false;
    Keyboard.dismiss();
    scrollRef.current?.scrollTo({
      animated: true,
      y: Math.max(0, parseButtonY.current - theme.spacing.md),
    });
  };
  const updateRawText = (nextRaw: string) => {
    const shouldScroll = shouldScrollAfterImportPaste(raw, nextRaw);
    if (shouldScroll) {
      pendingPasteScroll.current = true;
    }
    setRaw(nextRaw);
    if (shouldScroll) {
      requestAnimationFrame(() => requestAnimationFrame(scrollToParseButton));
    }
  };
  const measureParseButton = (event: LayoutChangeEvent) => {
    parseButtonY.current = event.nativeEvent.layout.y;
    scrollToParseButton();
  };
  return (
    <MysticScreen scroll scrollRef={scrollRef} maxWidth={960}>
      <MysticHeader
        eyebrow={t('importAssistant.eyebrow')}
        title={t('importAssistant.title')}
        subtitle={t('importAssistant.subtitle')}
        onBack={() => router.back()}
      />
      <Text variant="caption">{t('importAssistant.steps')}</Text>
      <Text variant="muted">{t('importAssistant.privacy')}</Text>
      <View style={styles.actionRow}>
        <Button
          label={t('importAssistant.copyPrompt')}
          variant="secondary"
          onPress={() => void copy(importAiPrompt(language), t('importAssistant.promptLabel'))}
        />
        <Button
          label={t('importAssistant.copySample')}
          variant="secondary"
          onPress={() => void copy(importSample(language), t('importAssistant.sampleLabel'))}
        />
      </View>
      {notice ? <Text>{notice}</Text> : null}
      <TextInput
        accessibilityLabel={t('importAssistant.pasteAccessibility')}
        multiline
        value={raw}
        onChangeText={updateRawText}
        placeholder="[Reading]"
        placeholderTextColor={theme.colors.textMuted}
        style={[styles.input, styles.rawInput]}
      />
      <View onLayout={measureParseButton}>
        <Button label={t('importAssistant.parse')} onPress={parse} />
      </View>
      {preview ? (
        <>
          <Text variant="subtitle">
            {t('importAssistant.reviewCount', { count: preview.readings.length })}
          </Text>
          {preview.globalWarnings.map((warning, index) => (
            <Text key={`${warning.code}-${index}`} style={styles.error}>
              {warning.message}
            </Text>
          ))}
          {preview.readings.map((c) => {
            const imported = result?.succeeded.some((x) => x.importId === c.importId);
            const failed = result?.failed.find((x) => x.importId === c.importId);
            return (
              <View key={c.importId} style={styles.card}>
                <Pressable
                  onPress={() =>
                    setOpen((s) => {
                      const n = new Set(s);
                      if (n.has(c.importId)) n.delete(c.importId);
                      else n.add(c.importId);
                      return n;
                    })
                  }
                >
                  <Text variant="subtitle">
                    #{c.sourceOrder} ·{' '}
                    {c.excluded
                      ? t('importAssistant.statuses.excluded')
                      : imported
                        ? t('importAssistant.statuses.imported')
                        : failed
                          ? t('importAssistant.statuses.failed')
                          : c.isValid && topicIds.has(c.importId)
                            ? t('importAssistant.statuses.ready')
                            : t('importAssistant.statuses.blocked')}
                  </Text>
                  <Text>{c.question || t('importAssistant.missingQuestion')}</Text>
                </Pressable>
                {open.has(c.importId) ? (
                  <View>
                    <TextInput
                      value={c.date ?? ''}
                      placeholder="YYYY-MM-DD"
                      onChangeText={(date) =>
                        change(c.importId, (x) =>
                          editCandidate(x, { date: date || null }, language),
                        )
                      }
                      style={styles.input}
                    />
                    <TextInput
                      value={c.question}
                      onChangeText={(question) =>
                        change(c.importId, (x) => editCandidate(x, { question }, language))
                      }
                      style={styles.input}
                    />
                    <TextInput
                      multiline
                      value={c.notes ?? ''}
                      onChangeText={(notes) =>
                        change(c.importId, (x) =>
                          editCandidate(x, { notes: notes || null }, language),
                        )
                      }
                      style={styles.input}
                    />
                    <Text>
                      {t('importAssistant.originalTopic', {
                        topic: c.topicText ?? t('importAssistant.none'),
                        status: topicIds.has(c.importId)
                          ? t('importAssistant.topicSelected')
                          : t('importAssistant.topicUnmatched'),
                      })}
                    </Text>
                    <TextInput
                      value={c.topicText ?? ''}
                      placeholder={t('importAssistant.newTopicPlaceholder')}
                      onChangeText={(topicText) =>
                        change(c.importId, (x) =>
                          editCandidate(x, { topicText: topicText || null }, language),
                        )
                      }
                      style={styles.input}
                    />
                    <Button
                      label={
                        creatingTopic === c.importId
                          ? t('importAssistant.creatingTopic')
                          : t('importAssistant.createTopic')
                      }
                      onPress={() =>
                        void (async () => {
                          const title = c.topicText?.trim();
                          if (!title || creatingTopic) {
                            setNotice(t('importAssistant.topicRequired'));
                            return;
                          }
                          setCreatingTopic(c.importId);
                          try {
                            const topic = await createOrReuseImportTopic(
                              title,
                              topics,
                              topicRepository,
                            );
                            setTopics((current) =>
                              current.some((item) => item.id === topic.id)
                                ? current
                                : [...current, topic],
                            );
                            setTopicIds(new Map(topicIds).set(c.importId, topic.id));
                            setQuestionTagIds((current) => {
                              const next = new Map(current);
                              next.delete(c.importId);
                              return next;
                            });
                          } catch {
                            setNotice(t('importAssistant.createTopicError'));
                          } finally {
                            setCreatingTopic(null);
                          }
                        })()
                      }
                    />
                    {topics.map((t) => (
                      <Button
                        key={t.id}
                        label={t.title}
                        onPress={() => {
                          setTopicIds(new Map(topicIds).set(c.importId, t.id));
                          setQuestionTagIds((current) => {
                            const next = new Map(current);
                            next.delete(c.importId);
                            return next;
                          });
                        }}
                      />
                    ))}
                    {topicIds.has(c.importId) ? (
                      <View style={styles.tagGroup}>
                        <Text>{t('importAssistant.questionTag')}</Text>
                        <Button
                          label={t('importAssistant.uncategorized')}
                          onPress={() =>
                            setQuestionTagIds((current) => {
                              const next = new Map(current);
                              next.delete(c.importId);
                              return next;
                            })
                          }
                        />
                        {questionTags
                          .filter((tag) => tag.topic_id === topicIds.get(c.importId))
                          .map((tag) => (
                            <Button
                              key={tag.id}
                              label={`${questionTagIds.get(c.importId) === tag.id ? '✓ ' : ''}${tag.name}`}
                              onPress={() =>
                                setQuestionTagIds(new Map(questionTagIds).set(c.importId, tag.id))
                              }
                            />
                          ))}
                      </View>
                    ) : null}
                    <Button
                      label={
                        c.excluded ? t('importAssistant.restore') : t('importAssistant.exclude')
                      }
                      onPress={() =>
                        change(c.importId, (x) =>
                          editCandidate(x, { excluded: !x.excluded }, language),
                        )
                      }
                    />
                    {c.cards.map((card, i) => (
                      <View key={`${i}-${card.rawCardName}`}>
                        <Text>{card.rawCardName}</Text>
                        <Button
                          label={t('importAssistant.previousCard')}
                          onPress={() =>
                            change(c.importId, (x) =>
                              editCard(
                                x,
                                i,
                                {
                                  tarotCardId:
                                    tarotCards[
                                      (tarotCards.findIndex((t) => t.id === card.tarotCardId) -
                                        1 +
                                        tarotCards.length) %
                                        tarotCards.length
                                    ]!.id,
                                  rawCardName: readingCopyCardName(
                                    tarotCards[
                                      (tarotCards.findIndex((t) => t.id === card.tarotCardId) -
                                        1 +
                                        tarotCards.length) %
                                        tarotCards.length
                                    ]!,
                                    language,
                                  ),
                                  warnings: [],
                                },
                                language,
                              ),
                            )
                          }
                        />
                        <Button
                          label={t('importAssistant.upright')}
                          onPress={() =>
                            change(c.importId, (x) =>
                              editCard(x, i, { orientation: 'upright' }, language),
                            )
                          }
                        />
                        <Button
                          label={t('importAssistant.reversed')}
                          onPress={() =>
                            change(c.importId, (x) =>
                              editCard(
                                x,
                                i,
                                { orientation: 'reversed', reversalVariant: null },
                                language,
                              ),
                            )
                          }
                        />
                        <Button
                          label={t('importAssistant.left')}
                          onPress={() =>
                            change(c.importId, (x) =>
                              editCard(
                                x,
                                i,
                                {
                                  orientation: 'reversed',
                                  reversalVariant: 'left',
                                },
                                language,
                              ),
                            )
                          }
                        />
                        <Button
                          label={t('importAssistant.right')}
                          onPress={() =>
                            change(c.importId, (x) =>
                              editCard(
                                x,
                                i,
                                {
                                  orientation: 'reversed',
                                  reversalVariant: 'right',
                                },
                                language,
                              ),
                            )
                          }
                        />
                        <Button
                          label={t('importAssistant.moveUp')}
                          onPress={() => change(c.importId, (x) => moveCard(x, i, -1, language))}
                        />
                        <Button
                          label={t('importAssistant.moveDown')}
                          onPress={() => change(c.importId, (x) => moveCard(x, i, 1, language))}
                        />
                        <Button
                          label={t('importAssistant.delete')}
                          onPress={() => change(c.importId, (x) => deleteCard(x, i, language))}
                        />
                      </View>
                    ))}
                    <Button
                      label={t('importAssistant.addCard')}
                      onPress={() =>
                        change(c.importId, (candidate) => addCard(candidate, language))
                      }
                    />
                    {[...c.warnings, ...c.cards.flatMap((k) => k.warnings)].map((w, i) => (
                      <Text key={`${w.code}-${i}`} style={styles.error}>
                        {w.message}
                      </Text>
                    ))}
                    {failed ? <Text style={styles.error}>{failed.error}</Text> : null}
                  </View>
                ) : null}
              </View>
            );
          })}
          <Button
            label={busy ? t('importAssistant.importing') : t('importAssistant.confirm')}
            onPress={() => void submit()}
          />
          {result ? (
            <View>
              <Text variant="subtitle">
                {t('importAssistant.result', {
                  success: result.succeeded.length,
                  failed: result.failed.length,
                  skipped: result.skipped.length,
                })}
              </Text>
              {result.succeeded.map((s) => {
                const c = preview.readings.find((x) => x.importId === s.importId);
                return (
                  <Button
                    key={s.importId}
                    label={t('importAssistant.openReading', {
                      question: c?.question ?? t('importAssistant.importedRecord'),
                    })}
                    onPress={() => router.push(`/readings/${s.readingId}` as never)}
                  />
                );
              })}
              {result.failed.length ? (
                <Button
                  label={t('importAssistant.retryFailed')}
                  onPress={() => void submit(true)}
                />
              ) : null}
            </View>
          ) : null}
          <Button label={t('importAssistant.reset')} onPress={reset} />
        </>
      ) : null}
    </MysticScreen>
  );
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
    input: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: 1,
      color: theme.colors.textPrimary,
      fontSize: theme.typography.body,
      minHeight: 48,
      padding: theme.spacing.lg,
      textAlignVertical: 'top',
    },
    rawInput: { minHeight: 180 },
    card: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: 1,
      gap: theme.spacing.sm,
      padding: theme.spacing.lg,
    },
    error: { color: theme.colors.danger },
    tagGroup: { gap: theme.spacing.xs },
  });
}
