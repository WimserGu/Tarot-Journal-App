import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { MoonButton as Button, MysticScreen, MysticText as Text } from '@/components/mystic';
import { IconButton } from '@/features/topics/components/IconButton';
import { reversalStateLabel } from '@/features/draw/reversalPresentation';
import { readingCopyCardName } from '@/features/draw/copyReadingPrompt';
import { TopicIcon } from '@/features/topics/components/TopicIcon';
import {
  questionTagRepository,
  readingRepository,
  topicRepository,
} from '@/repositories/repositoryFactory';
import type { QuestionTag } from '@/domain/types';
import type { ReadingTimelineItem } from '@/features/readings/readingRepository';
import {
  assignQuestionTagToReadings,
  toggleSelectedReading,
} from '@/features/questionTags/batchQuestionTagCoordinator';
import { addRelationshipQuestionTagPresets } from '@/features/questionTags/questionTagPresets';
import {
  normalizeQuestionTagName,
  RELATIONSHIP_QUESTION_TAG_PRESETS,
  type RelationshipQuestionTagPreset,
} from '@/features/questionTags/questionTagRepository';
import { formatTopicDate, getCurrentTimeZone } from '@/features/topics/topicPresentation';
import type { TopicDeletionSummary } from '@/features/topics/topicRepository';
import { useTopicDetail } from '@/features/topics/useTopics';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const relationshipPresetKeys: Record<
  RelationshipQuestionTagPreset,
  'theirThoughts' | 'myState' | 'relationshipDirection' | 'communication' | 'actionAdvice'
> = {
  对方的想法: 'theirThoughts',
  我的状态: 'myState',
  关系走向: 'relationshipDirection',
  沟通: 'communication',
  行动建议: 'actionAdvice',
};

function createOptimisticQuestionTag(topicId: string, userId: string, name: string): QuestionTag {
  const normalizedName = normalizeQuestionTagName(name);
  const now = new Date().toISOString();
  return {
    id: `optimistic-question-tag-${normalizedName}`,
    user_id: userId,
    topic_id: topicId,
    name: name.trim(),
    normalized_name: normalizedName,
    created_at: now,
    updated_at: now,
  };
}

function mergeQuestionTags(
  current: readonly QuestionTag[],
  incoming: readonly QuestionTag[],
): QuestionTag[] {
  const incomingNames = new Set(incoming.map((tag) => tag.normalized_name));
  return [...current.filter((tag) => !incomingNames.has(tag.normalized_name)), ...incoming].sort(
    (left, right) => left.name.localeCompare(right.name, 'zh-CN'),
  );
}

export default function TopicDetailScreen() {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useRouter();
  const params = useLocalSearchParams<{ topicId?: string | string[] }>();
  const topicId = firstRouteParam(params.topicId);
  const {
    data: detail,
    error_message: errorMessage,
    is_loading: isLoading,
    reload,
  } = useTopicDetail(topicId);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [questionTags, setQuestionTags] = useState<QuestionTag[]>([]);
  const [tagName, setTagName] = useState('');
  const [tagError, setTagError] = useState<string | null>(null);
  const [isSavingTag, setSavingTag] = useState(false);
  const [deletingTagId, setDeletingTagId] = useState<string | null>(null);
  const [selectedPresets, setSelectedPresets] = useState<Set<RelationshipQuestionTagPreset>>(
    () => new Set(),
  );
  const [topicReadings, setTopicReadings] = useState<ReadingTimelineItem[]>([]);
  const [isBatchSelecting, setBatchSelecting] = useState(false);
  const [selectedReadingIds, setSelectedReadingIds] = useState<Set<string>>(() => new Set());
  const [batchQuestionTagId, setBatchQuestionTagId] = useState<string | null>(null);
  const [isApplyingBatchTag, setApplyingBatchTag] = useState(false);
  const [batchTagError, setBatchTagError] = useState<string | null>(null);
  const timeZone = getCurrentTimeZone();
  const relationshipPresetName = (preset: RelationshipQuestionTagPreset) =>
    t(`topics.detail.presets.${relationshipPresetKeys[preset]}`);
  const readingCardLabel = (reading: ReadingTimelineItem): string => {
    if (reading.cards.length === 0) return t('topics.detail.noCard');
    return reading.cards
      .map((card) => {
        const position = card.position_name ? `${card.position_name}: ` : '';
        const cardName = card.tarot_card
          ? readingCopyCardName(card.tarot_card, language)
          : t('topics.detail.noCard');
        return `${position}${cardName} · ${reversalStateLabel(
          card.orientation,
          card.reversalVariant,
          language,
        )}`;
      })
      .join(' / ');
  };

  const loadQuestionTags = useCallback(async () => {
    if (!topicId) return;
    setQuestionTags(await questionTagRepository.listQuestionTags(topicId));
  }, [topicId]);

  const loadTopicReadings = useCallback(async () => {
    if (!topicId) return;
    setTopicReadings(await readingRepository.listReadings({ topic_id: topicId }));
  }, [topicId]);

  useEffect(() => {
    void loadQuestionTags().catch(() => setTagError(t('topics.detail.errors.loadTags')));
    return questionTagRepository.subscribe(() => void loadQuestionTags());
  }, [loadQuestionTags, t]);

  useEffect(() => {
    void loadTopicReadings().catch(() =>
      setBatchTagError(t('topics.detail.errors.loadRecords')),
    );
    return readingRepository.subscribe(() => void loadTopicReadings());
  }, [loadTopicReadings, t]);

  const createTag = async (name: string) => {
    if (!detail || isSavingTag) return;
    const previousTags = questionTags;
    const optimisticTag = createOptimisticQuestionTag(detail.topic.id, detail.topic.user_id, name);
    setSavingTag(true);
    setTagError(null);
    setQuestionTags((current) => mergeQuestionTags(current, [optimisticTag]));
    try {
      const savedTag = await questionTagRepository.createOrReuseQuestionTag({
        topic_id: detail.topic.id,
        name,
      });
      setQuestionTags((current) => mergeQuestionTags(current, [savedTag]));
      setTagName('');
    } catch {
      setQuestionTags(previousTags);
      setTagError(t('topics.detail.errors.createTag'));
    } finally {
      setSavingTag(false);
    }
  };

  const addRelationshipPresets = async () => {
    if (!detail || isSavingTag || selectedPresets.size === 0) return;
    const presets = [...selectedPresets];
    const optimisticTags = presets.map((preset) =>
      createOptimisticQuestionTag(
        detail.topic.id,
        detail.topic.user_id,
        relationshipPresetName(preset),
      ),
    );
    setSavingTag(true);
    setTagError(null);
    setQuestionTags((current) => mergeQuestionTags(current, optimisticTags));
    try {
      const savedTags = await addRelationshipQuestionTagPresets(
        questionTagRepository,
        detail.topic.id,
        presets,
        relationshipPresetName,
      );
      setQuestionTags((current) => mergeQuestionTags(current, savedTags));
      setSelectedPresets(new Set());
    } catch {
      await loadQuestionTags().catch(() => undefined);
      setTagError(t('topics.detail.errors.addPresets'));
    } finally {
      setSavingTag(false);
    }
  };

  const togglePreset = (preset: RelationshipQuestionTagPreset) => {
    setSelectedPresets((current) => {
      const next = new Set(current);
      if (next.has(preset)) next.delete(preset);
      else next.add(preset);
      return next;
    });
  };

  const deleteTag = async (tag: QuestionTag) => {
    if (deletingTagId || isSavingTag) return;
    const previousTags = questionTags;
    setDeletingTagId(tag.id);
    setTagError(null);
    setQuestionTags((current) => current.filter((item) => item.id !== tag.id));
    try {
      await questionTagRepository.deleteQuestionTag(tag.id);
    } catch {
      setQuestionTags(previousTags);
      setTagError(t('topics.detail.errors.deleteTag'));
    } finally {
      setDeletingTagId(null);
    }
  };

  const cancelBatchSelection = () => {
    if (isApplyingBatchTag) return;
    setBatchSelecting(false);
    setSelectedReadingIds(new Set());
    setBatchQuestionTagId(null);
    setBatchTagError(null);
  };

  const applyBatchQuestionTag = async () => {
    if (!detail || !batchQuestionTagId || isApplyingBatchTag) return;
    setApplyingBatchTag(true);
    setBatchTagError(null);
    try {
      await assignQuestionTagToReadings(readingRepository, {
        topic_id: detail.topic.id,
        question_tag_ids: [batchQuestionTagId],
        reading_ids: [...selectedReadingIds],
      });
      await Promise.all([loadTopicReadings(), reload()]);
      setBatchSelecting(false);
      setSelectedReadingIds(new Set());
      setBatchQuestionTagId(null);
    } catch {
      setBatchTagError(t('topics.detail.errors.batchTag'));
    } finally {
      setApplyingBatchTag(false);
    }
  };

  const deleteTopic = async () => {
    if (!detail) {
      return;
    }

    setDeleteError(null);

    try {
      await topicRepository.deleteTopic(detail.topic.id);
      router.replace('/topics');
    } catch {
      setDeleteError(t('topics.detail.errors.deleteTopic'));
    }
  };

  const confirmDelete = () => {
    if (!detail) {
      return;
    }

    const summary: TopicDeletionSummary = detail.deletion_summary;
    Alert.alert(
      t('topics.detail.deleteTitle'),
      t('topics.detail.deleteMessage', {
        cards: summary.reading_card_count,
        questions: summary.question_count,
        readings: summary.reading_count,
        topic: summary.topic_title,
      }),
      [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('topics.detail.delete'), style: 'destructive', onPress: () => void deleteTopic() },
    ]);
  };

  if (isLoading) {
    return (
      <MysticScreen>
        <Text variant="muted">{t('topics.detail.loading')}</Text>
      </MysticScreen>
    );
  }

  if (errorMessage) {
    return (
      <MysticScreen>
        <Text>{errorMessage}</Text>
        <Button label={t('topics.detail.retry')} onPress={() => void reload()} />
        <Button label={t('topics.detail.back')} onPress={() => router.replace('/topics')} />
      </MysticScreen>
    );
  }

  if (!detail) {
    return (
      <MysticScreen>
        <Text variant="subtitle">{t('topics.detail.notFound')}</Text>
        <Button label={t('topics.detail.back')} onPress={() => router.replace('/topics')} />
      </MysticScreen>
    );
  }

  const isRelationshipTopic = detail.topic.icon === 'heart' || detail.topic.title.includes('关系');

  return (
    <MysticScreen scroll maxWidth={1040}>
      <View style={styles.topBar}>
        <IconButton
          accessibilityLabel={t('topics.detail.back')}
          icon="arrow-back"
          onPress={() => router.back()}
        />
        <View style={styles.topActions}>
          <IconButton
            accessibilityLabel={t('topics.detail.editAccessibility')}
            icon="pencil-outline"
            onPress={() =>
              router.push({ pathname: '/topics/edit', params: { topicId: detail.topic.id } })
            }
          />
          <IconButton
            accessibilityLabel={t('topics.detail.deleteAccessibility')}
            icon="trash-outline"
            onPress={confirmDelete}
            tone="danger"
          />
        </View>
      </View>

      <View style={styles.topicHeader}>
        <View style={styles.topicIconBox}>
          <TopicIcon icon={detail.topic.icon} size={30} />
        </View>
        <View style={styles.topicCopy}>
          <View style={styles.titleRow}>
            <Text variant="title">{detail.topic.title}</Text>
            {detail.topic.is_pinned ? (
              <Text style={styles.pinnedLabel}>{t('topics.detail.pinned')}</Text>
            ) : null}
          </View>
          {detail.topic.description ? <Text>{detail.topic.description}</Text> : null}
          <Text variant="muted">
            {t('topics.detail.createdUpdated', {
              created: formatTopicDate(detail.topic.created_at, timeZone, language),
              updated: formatTopicDate(detail.topic.updated_at, timeZone, language),
            })}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <Button
          label={t('topics.detail.newReading')}
          onPress={() =>
            router.push({ pathname: '/readings/new', params: { topicId: detail.topic.id } })
          }
        />
        <Button
          label={t('topics.detail.newQuestion')}
          onPress={() =>
            router.push({ pathname: '/questions/new', params: { topicId: detail.topic.id } })
          }
        />
        <Button
          label={t('topics.detail.timeline')}
          onPress={() =>
            router.push({ pathname: '/topics/timeline', params: { topicId: detail.topic.id } })
          }
        />
      </View>

      <View style={styles.statRow}>
        <Text variant="subtitle">{t('topics.detail.recordCount')}</Text>
        <Text style={styles.statValue}>{detail.record_count}</Text>
      </View>

      <View style={styles.section}>
        <Text variant="subtitle">{t('topics.detail.mostFrequent')}</Text>
        {detail.most_frequent_cards.length > 0 ? (
          detail.most_frequent_cards.map((card) => (
            <Text key={card.tarot_card.id}>
              {t('topics.detail.occurrences', {
                card: readingCopyCardName(card.tarot_card, language),
                count: card.occurrence_count,
              })}
            </Text>
          ))
        ) : (
          <Text variant="muted">{t('topics.detail.noFrequent')}</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text variant="subtitle">{t('topics.detail.fixedQuestions')}</Text>
        <View style={styles.tagPanel}>
          <Text variant="subtitle">{t('topics.detail.questionTags')}</Text>
          <Text variant="muted">
            {t('topics.detail.tagScope', { topic: detail.topic.title })}
          </Text>
          <View style={styles.tagWrap}>
            {questionTags.length > 0 ? (
              questionTags.map((tag) => (
                <View key={tag.id} style={styles.tagChip}>
                  <Text>{tag.name}</Text>
                  <Pressable
                    accessibilityLabel={t('topics.detail.deleteTag', { tag: tag.name })}
                    accessibilityRole="button"
                    disabled={deletingTagId !== null || isSavingTag}
                    hitSlop={8}
                    onPress={() => void deleteTag(tag)}
                    style={({ pressed }) => [
                      styles.tagDeleteButton,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Ionicons color={theme.colors.danger} name="close" size={14} />
                  </Pressable>
                </View>
              ))
            ) : (
              <Text variant="muted">{t('topics.detail.noTags')}</Text>
            )}
          </View>
          <TextInput
            accessibilityLabel={t('topics.detail.tagNameAccessibility')}
            editable={!isSavingTag}
            maxLength={40}
            onChangeText={setTagName}
            placeholder={t('topics.detail.tagPlaceholder')}
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
            value={tagName}
          />
          <View style={styles.actions}>
            <Button
              disabled={isSavingTag || tagName.trim().length === 0}
              label={
                isSavingTag ? t('topics.detail.saving') : t('topics.detail.addTag')
              }
              onPress={() => void createTag(tagName)}
            />
            {isRelationshipTopic ? (
              <Button
                disabled={isSavingTag || selectedPresets.size === 0}
                label={t('topics.detail.addPresets')}
                onPress={() => void addRelationshipPresets()}
              />
            ) : null}
          </View>
          {isRelationshipTopic ? (
            <View style={styles.recommendationPanel}>
              <Text variant="muted">{t('topics.detail.presetTitle')}</Text>
              <View style={styles.tagWrap}>
                {RELATIONSHIP_QUESTION_TAG_PRESETS.map((preset) => {
                  const presetName = relationshipPresetName(preset);
                  const isAdded = questionTags.some(
                    (tag) => tag.name === preset || tag.name === presetName,
                  );
                  const isSelected = selectedPresets.has(preset);
                  return (
                    <Pressable
                      accessibilityLabel={t('topics.detail.presetAccessibility', {
                        action: isAdded
                          ? t('topics.detail.added')
                          : isSelected
                            ? t('topics.detail.deselect')
                            : t('topics.detail.select'),
                        tag: presetName,
                      })}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isAdded || isSelected, disabled: isAdded }}
                      disabled={isAdded || isSavingTag}
                      key={preset}
                      onPress={() => togglePreset(preset)}
                      style={({ pressed }) => [
                        styles.recommendationTab,
                        isSelected ? styles.recommendationTabSelected : null,
                        isAdded ? styles.recommendationTabAdded : null,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <Text style={isSelected ? styles.recommendationTabTextSelected : undefined}>
                        {presetName}
                        {isAdded ? ` · ${t('topics.detail.added')}` : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          {tagError ? <Text style={styles.errorText}>{tagError}</Text> : null}
        </View>
        {detail.fixed_questions.length > 0 ? (
          detail.fixed_questions.map((question) => (
            <View key={question.id} style={styles.rowCard}>
              <Text>{question.question_text}</Text>
              <Text variant="muted">
                {t(`topics.detail.frequencies.${question.frequency}`)} ·{' '}
                {question.is_active
                  ? t('topics.detail.active')
                  : t('topics.detail.inactive')}
              </Text>
              <Pressable
                accessibilityLabel={t('topics.detail.historyAccessibility', {
                  question: question.question_text,
                })}
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: '/questions/history',
                    params: { questionTemplateId: question.id, topicId: detail.topic.id },
                  })
                }
                style={({ pressed }) => [styles.historyLink, pressed ? styles.pressed : null]}
              >
                <Text style={styles.historyLinkLabel}>
                  {t('topics.detail.questionHistory')}
                </Text>
              </Pressable>
            </View>
          ))
        ) : (
          <Text variant="muted">{t('topics.detail.noQuestions')}</Text>
        )}
      </View>

      <View style={styles.section}>
        <View style={styles.recordHeader}>
          <Text variant="subtitle">{t('topics.detail.records')}</Text>
          {!isBatchSelecting ? (
            <Button
              disabled={topicReadings.length === 0}
              label={t('topics.detail.batchTags')}
              onPress={() => setBatchSelecting(true)}
            />
          ) : null}
        </View>
        {isBatchSelecting ? (
          <View style={styles.batchPanel}>
            <Text>
              {t('topics.detail.selectedRecords', { count: selectedReadingIds.size })}
            </Text>
            <Text variant="muted">{t('topics.detail.replaceTag')}</Text>
            <View style={styles.tagWrap}>
              {questionTags.map((tag) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: batchQuestionTagId === tag.id }}
                  key={tag.id}
                  onPress={() => setBatchQuestionTagId(tag.id)}
                  style={[
                    styles.recommendationTab,
                    batchQuestionTagId === tag.id ? styles.recommendationTabSelected : null,
                  ]}
                >
                  <Text
                    style={
                      batchQuestionTagId === tag.id
                        ? styles.recommendationTabTextSelected
                        : undefined
                    }
                  >
                    {tag.name}
                  </Text>
                </Pressable>
              ))}
              {questionTags.length === 0 ? (
                <Text variant="muted">{t('topics.detail.createTagFirst')}</Text>
              ) : null}
            </View>
            <View style={styles.actions}>
              <Button
                disabled={
                  isApplyingBatchTag || selectedReadingIds.size === 0 || !batchQuestionTagId
                }
                label={
                  isApplyingBatchTag
                    ? t('topics.detail.applying')
                    : t('topics.detail.applyTag')
                }
                onPress={() => void applyBatchQuestionTag()}
              />
              <Button
                disabled={isApplyingBatchTag}
                label={t('topics.detail.cancelBatch')}
                onPress={cancelBatchSelection}
              />
            </View>
            {batchTagError ? <Text style={styles.errorText}>{batchTagError}</Text> : null}
          </View>
        ) : null}
        {topicReadings.length > 0 ? (
          topicReadings.map((reading) => (
            <Pressable
              accessibilityHint={
                isBatchSelecting
                  ? t('topics.detail.selectHint')
                  : t('topics.detail.openHint')
              }
              accessibilityLabel={t(
                isBatchSelecting ? 'topics.detail.selectRecord' : 'topics.detail.viewRecord',
                { question: reading.question_text },
              )}
              accessibilityRole={isBatchSelecting ? 'checkbox' : 'button'}
              accessibilityState={
                isBatchSelecting
                  ? { checked: selectedReadingIds.has(reading.reading.id) }
                  : undefined
              }
              key={reading.reading.id}
              onPress={() => {
                if (isBatchSelecting) {
                  setSelectedReadingIds((current) =>
                    toggleSelectedReading(current, reading.reading.id),
                  );
                  return;
                }
                router.push({
                  pathname: '/readings/[readingId]',
                  params: { readingId: reading.reading.id },
                });
              }}
              style={({ pressed }) => [
                styles.rowCard,
                selectedReadingIds.has(reading.reading.id) ? styles.rowCardSelected : null,
                pressed ? styles.pressed : null,
              ]}
            >
              <View style={styles.recordHeader}>
                <Text>
                  {formatTopicDate(reading.reading.reading_at, timeZone, language)}
                </Text>
                <View style={styles.recordAction}>
                  {isBatchSelecting ? (
                    <Ionicons
                      color={
                        selectedReadingIds.has(reading.reading.id)
                          ? theme.colors.primarySoft
                          : theme.colors.textMuted
                      }
                      name={
                        selectedReadingIds.has(reading.reading.id) ? 'checkbox' : 'square-outline'
                      }
                      size={22}
                    />
                  ) : null}
                  <Text variant="muted">
                    {reading.reading.status === 'draft'
                      ? t('topics.detail.draft')
                      : t('topics.detail.saved')}
                  </Text>
                  {!isBatchSelecting ? (
                    <Ionicons color={theme.colors.textMuted} name="chevron-forward" size={18} />
                  ) : null}
                </View>
              </View>
              <Text>{reading.question_text}</Text>
              <View style={styles.tagWrap}>
                {(reading.question_tags.length > 0 ? reading.question_tags : [null]).map((tag) => (
                  <View
                    key={tag?.id ?? 'unclassified'}
                    style={[
                      styles.recordTag,
                      tag ? styles.recordTagAssigned : styles.recordTagEmpty,
                    ]}
                  >
                    <Ionicons
                      color={tag ? theme.colors.primarySoft : theme.colors.textMuted}
                      name="pricetag-outline"
                      size={14}
                    />
                    <Text
                      style={tag ? styles.recordTagTextAssigned : styles.recordTagTextEmpty}
                      variant="caption"
                    >
                      {tag?.name ?? t('topics.detail.noTag')}
                    </Text>
                  </View>
                ))}
              </View>
              <Text variant="muted">{readingCardLabel(reading)}</Text>
            </Pressable>
          ))
        ) : (
          <Text variant="muted">{t('topics.detail.noRecords')}</Text>
        )}
      </View>

      {deleteError ? <Text style={styles.errorText}>{deleteError}</Text> : null}
    </MysticScreen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    batchPanel: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: theme.borders.hairline,
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
    },
    errorText: {
      color: theme.colors.danger,
    },
    historyLink: {
      alignSelf: 'flex-start',
      minHeight: 36,
      justifyContent: 'center',
    },
    historyLinkLabel: {
      color: theme.colors.primarySoft,
      fontWeight: '700',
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
    pinnedLabel: {
      color: theme.colors.primarySoft,
      fontWeight: '700',
    },
    pressed: {
      opacity: 0.72,
    },
    recordHeader: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      justifyContent: 'space-between',
    },
    recordTag: {
      alignItems: 'center',
      alignSelf: 'flex-start',
      borderRadius: theme.radii.pill,
      borderWidth: theme.borders.hairline,
      flexDirection: 'row',
      gap: theme.spacing.xs,
      marginVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    recordTagAssigned: {
      backgroundColor: theme.colors.glassElevated,
      borderColor: theme.colors.primarySoft,
    },
    recordTagEmpty: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
    },
    recordTagTextAssigned: {
      color: theme.colors.primarySoft,
      fontWeight: '700',
    },
    recordTagTextEmpty: {
      color: theme.colors.textMuted,
    },
    recordAction: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: theme.spacing.xs,
    },
    recommendationPanel: {
      gap: theme.spacing.xs,
    },
    recommendationTab: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    recommendationTabAdded: {
      opacity: 0.55,
    },
    recommendationTabSelected: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primarySoft,
    },
    recommendationTabTextSelected: {
      color: theme.colors.textPrimary,
      fontWeight: '700',
    },
    rowCard: {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.lg,
      borderWidth: 1,
      gap: theme.spacing.xs,
      padding: theme.spacing.lg,
    },
    rowCardSelected: {
      borderColor: theme.colors.primarySoft,
      borderWidth: 2,
    },
    section: {
      gap: theme.spacing.md,
    },
    tagChip: {
      alignItems: 'center',
      backgroundColor: theme.colors.glassElevated,
      borderRadius: theme.radii.md,
      paddingLeft: theme.spacing.sm,
      paddingRight: theme.spacing.lg,
      paddingVertical: theme.spacing.xs,
      position: 'relative',
    },
    tagDeleteButton: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 20,
      minWidth: 20,
      position: 'absolute',
      right: 0,
      top: -4,
    },
    tagPanel: {
      borderBottomColor: theme.colors.divider,
      borderBottomWidth: 1,
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.md,
    },
    tagWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    statRow: {
      alignItems: 'baseline',
      borderBottomColor: theme.colors.divider,
      borderTopColor: theme.colors.divider,
      borderBottomWidth: 1,
      borderTopWidth: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: theme.spacing.md,
    },
    statValue: {
      color: theme.colors.primarySoft,
      fontSize: 28,
      fontWeight: '700',
      lineHeight: 34,
    },
    titleRow: {
      alignItems: 'baseline',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    topActions: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    topBar: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    topicCopy: {
      flex: 1,
      flexShrink: 1,
      gap: theme.spacing.sm,
    },
    topicHeader: {
      alignItems: 'flex-start',
      flexDirection: 'row',
      gap: theme.spacing.md,
    },
    topicIconBox: {
      alignItems: 'center',
      backgroundColor: theme.colors.glassSubtle,
      borderRadius: theme.radii.md,
      height: 64,
      justifyContent: 'center',
      width: 64,
    },
  });
}
