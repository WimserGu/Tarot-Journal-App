import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { GlassPanel, MoonButton, MysticText } from '@/components/mystic';
import type { QuestionDrawMode, QuestionTemplate, Topic } from '@/domain/types';
import {
  QUESTION_DRAW_MODE_OPTIONS,
  questionDrawModeLabel,
} from '@/features/questions/questionDrawMode';
import { saveTodayQuestion } from '@/features/questions/todayQuestionCoordinator';
import { questionTemplateRepository } from '@/repositories/repositoryFactory';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

export function TodayQuestionManagerModal({
  editing,
  onClose,
  onSaved,
  topics,
  visible,
}: {
  editing: QuestionTemplate | null;
  onClose: () => void;
  onSaved: (template: QuestionTemplate) => void;
  topics: readonly Topic[];
  visible: boolean;
}) {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const [questionText, setQuestionText] = useState(() =>
    t('home.questionManager.defaultQuestion'),
  );
  const [topicId, setTopicId] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [drawMode, setDrawMode] = useState<QuestionDrawMode>('single-card');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    Keyboard.dismiss();
    onClose();
  };

  useEffect(() => {
    if (!visible) return;
    setQuestionText(editing?.question_text ?? t('home.questionManager.defaultQuestion'));
    setTopicId(editing?.topic_id ?? topics[0]?.id ?? '');
    setFrequency(editing?.frequency === 'weekly' ? 'weekly' : 'daily');
    setDrawMode(editing?.draw_mode ?? 'single-card');
    setError(null);
  }, [editing, t, topics, visible]);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await saveTodayQuestion(
        questionTemplateRepository,
        {
          drawMode,
          frequency,
          questionText,
          topicId,
          template: editing ?? undefined,
        },
        {
          duplicate: t('home.questionManager.duplicateError'),
          notFound: t('home.questionManager.notFoundError'),
        },
      );
      onSaved(saved);
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('home.questionManager.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={close}
      presentationStyle="overFullScreen"
      transparent
      visible={visible}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          keyboardShouldPersistTaps="handled"
          style={styles.scroll}
        >
          <Pressable accessible={false} onPress={Keyboard.dismiss} style={styles.panelPressable}>
            <GlassPanel style={styles.panel} variant="elevated">
              <MysticText variant="pageTitle">
                {t(
                  editing
                    ? 'home.questionManager.editTitle'
                    : 'home.questionManager.addTitle',
                )}
              </MysticText>
              <MysticText variant="caption">{t('home.questionManager.description')}</MysticText>
              <MysticText variant="cardTitle">{t('home.questionManager.question')}</MysticText>
              <TextInput
                accessibilityLabel={t('home.questionManager.questionAccessibility')}
                blurOnSubmit
                multiline
                onChangeText={setQuestionText}
                onPressIn={(event) => event.stopPropagation()}
                placeholder={t('home.questionManager.questionPlaceholder')}
                placeholderTextColor={theme.colors.textMuted}
                returnKeyType="done"
                style={{
                  backgroundColor: theme.colors.glassSubtle,
                  borderColor: theme.colors.glassBorder,
                  borderRadius: theme.radii.md,
                  borderWidth: 1,
                  color: theme.colors.textPrimary,
                  fontSize: theme.typography.body,
                  minHeight: 92,
                  padding: theme.spacing.md,
                  textAlignVertical: 'top',
                }}
                value={questionText}
              />
              <MysticText variant="cardTitle">{t('home.questionManager.topic')}</MysticText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                {topics.map((topic) => {
                  const selected = topicId === topic.id;
                  return (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      key={topic.id}
                      onPress={() => {
                        Keyboard.dismiss();
                        setTopicId(topic.id);
                      }}
                      style={({ pressed }) => ({
                        backgroundColor: selected ? theme.colors.primary : theme.colors.glassSubtle,
                        borderColor: selected ? theme.colors.primarySoft : theme.colors.glassBorder,
                        borderRadius: theme.radii.pill,
                        borderWidth: 1,
                        minHeight: 42,
                        justifyContent: 'center',
                        opacity: pressed ? theme.opacity.pressed : 1,
                        paddingHorizontal: theme.spacing.md,
                      })}
                    >
                      <MysticText variant="caption">{topic.title}</MysticText>
                    </Pressable>
                  );
                })}
              </View>
              <MysticText variant="cardTitle">{t('home.questionManager.drawMode')}</MysticText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                {QUESTION_DRAW_MODE_OPTIONS.map(({ value }) => {
                  const selected = drawMode === value;
                  return (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      key={value}
                      onPress={() => {
                        Keyboard.dismiss();
                        setDrawMode(value);
                      }}
                      style={({ pressed }) => ({
                        backgroundColor: selected ? theme.colors.primary : theme.colors.glassSubtle,
                        borderColor: selected ? theme.colors.primarySoft : theme.colors.glassBorder,
                        borderRadius: theme.radii.pill,
                        borderWidth: 1,
                        justifyContent: 'center',
                        minHeight: 42,
                        opacity: pressed ? theme.opacity.pressed : 1,
                        paddingHorizontal: theme.spacing.md,
                      })}
                    >
                      <MysticText variant="caption">
                        {questionDrawModeLabel(value, language)}
                      </MysticText>
                    </Pressable>
                  );
                })}
              </View>
              <MysticText variant="cardTitle">{t('home.questionManager.frequency')}</MysticText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                {(
                  [
                    ['daily', t('home.questionManager.daily')],
                    ['weekly', t('home.questionManager.weekly')],
                  ] as const
                ).map(([value, label]) => {
                  const selected = frequency === value;
                  return (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      key={value}
                      onPress={() => {
                        Keyboard.dismiss();
                        setFrequency(value);
                      }}
                      style={({ pressed }) => ({
                        backgroundColor: selected ? theme.colors.primary : theme.colors.glassSubtle,
                        borderColor: selected ? theme.colors.primarySoft : theme.colors.glassBorder,
                        borderRadius: theme.radii.pill,
                        borderWidth: 1,
                        minHeight: 42,
                        justifyContent: 'center',
                        opacity: pressed ? theme.opacity.pressed : 1,
                        paddingHorizontal: theme.spacing.md,
                      })}
                    >
                      <MysticText variant="caption">{label}</MysticText>
                    </Pressable>
                  );
                })}
              </View>
              {topics.length === 0 ? (
                <MysticText style={{ color: theme.colors.danger }}>
                  {t('home.questionManager.missingTopic')}
                </MysticText>
              ) : null}
              {error ? (
                <MysticText style={{ color: theme.colors.danger }}>{error}</MysticText>
              ) : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                <MoonButton
                  disabled={saving || !questionText.trim() || !topicId}
                  label={t('home.questionManager.save')}
                  loading={saving}
                  onPress={() => void save()}
                />
                <MoonButton
                  disabled={saving}
                  label={t('home.questionManager.cancel')}
                  onPress={close}
                  variant="ghost"
                />
              </View>
            </GlassPanel>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  panel: { width: '100%' },
  panelPressable: { alignSelf: 'center', maxWidth: 680, width: '100%' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 20 },
});
