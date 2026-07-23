import { useState } from 'react';
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { TextInput, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  GlassPanel,
  MoonButton as Button,
  MysticHeader,
  MysticScreen as Screen,
  MysticText as Text,
} from '@/components/mystic';
import { useAuth } from '@/features/auth/AuthProvider';
import { questionTemplateRepository, topicRepository } from '@/repositories/repositoryFactory';
import type { AppTheme } from '@/theme/types';
import { useAppTheme } from '@/theme/useAppTheme';
export default function OnboardingScreen() {
  const router = useRouter();
  const styles = useOnboardingStyles();
  const { theme } = useAppTheme();
  const pathname = usePathname();
  const { review } = useLocalSearchParams<{ review?: string }>();
  const reviewMode = review === '1' || pathname.endsWith('onboarding-review');
  const { completeOnboarding } = useAuth();
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [topicName, setTopicName] = useState('');
  const [question, setQuestion] = useState(() => t('onboarding.defaultQuestion'));
  const [topicId, setTopicId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const finish = async () => {
    await completeOnboarding();
    router.replace('/');
  };
  const createTopic = async () => {
    if (!topicName.trim()) {
      setError(t('onboarding.errors.topicRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const topic = await topicRepository.createTopic({
        name: topicName,
        description: '',
        icon: 'sparkles',
        isPinned: false,
      });
      setTopicId(topic.id);
      setStep(2);
    } catch {
      setError(t('onboarding.errors.createTopic'));
    } finally {
      setBusy(false);
    }
  };
  const createQuestion = async () => {
    if (!topicId) return finish();
    if (!question.trim()) {
      setError(t('onboarding.errors.questionRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await questionTemplateRepository.createQuestionTemplate({
        topic_id: topicId,
        question_text: question,
        frequency: 'daily',
        draw_mode: 'single-card',
        is_active: true,
        is_pinned: false,
        position_names: [],
      });
      await finish();
    } catch {
      setError(t('onboarding.errors.createQuestion'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen maxWidth={680} scroll>
      <MysticHeader
        eyebrow={reviewMode ? t('onboarding.eyebrow.review') : t('onboarding.eyebrow.firstUse')}
        subtitle={t('onboarding.step', { current: step + 1, total: 3 })}
        title={t('onboarding.title')}
      />
      <GlassPanel variant="elevated">
        {step === 0 ? (
          <>
            <Text variant="title">{t('onboarding.intro.title')}</Text>
            <Text>{t('onboarding.intro.body')}</Text>
            <Button label={t('onboarding.intro.start')} onPress={() => setStep(1)} />
            <Button
              label={reviewMode ? t('onboarding.skipReview') : t('onboarding.skipSetup')}
              onPress={() => void finish()}
              variant="ghost"
            />
          </>
        ) : null}
        {step === 1 ? (
          <>
            <Text variant="title">{t('onboarding.topic.title')}</Text>
            <TextInput
              accessibilityLabel={t('onboarding.topic.accessibilityLabel')}
              value={topicName}
              onChangeText={setTopicName}
              placeholder={t('onboarding.topic.placeholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={styles.input}
            />
            <Button
              disabled={busy}
              label={busy ? t('onboarding.topic.creating') : t('onboarding.topic.create')}
              onPress={() => void createTopic()}
            />
            <Button
              label={t('onboarding.topic.skip')}
              onPress={() => setStep(2)}
              variant="ghost"
            />
          </>
        ) : null}
        {step === 2 ? (
          <>
            <Text variant="title">{t('onboarding.question.title')}</Text>
            {topicId ? (
              <>
                <TextInput
                  accessibilityLabel={t('onboarding.question.accessibilityLabel')}
                  value={question}
                  onChangeText={setQuestion}
                  placeholder={t('onboarding.question.placeholder')}
                  placeholderTextColor={theme.colors.textMuted}
                  style={styles.input}
                />
                <Button
                  disabled={busy}
                  label={
                    busy ? t('onboarding.question.creating') : t('onboarding.question.create')
                  }
                  onPress={() => void createQuestion()}
                />
              </>
            ) : (
              <Text variant="muted">{t('onboarding.question.skippedTopic')}</Text>
            )}
            <Button label={t('onboarding.skipAndFinish')} onPress={() => void finish()} variant="ghost" />
          </>
        ) : null}
        {error ? (
          <Text accessibilityLiveRegion="polite" style={{ color: theme.colors.danger }}>
            {error}
          </Text>
        ) : null}
      </GlassPanel>
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    input: {
      backgroundColor: theme.colors.glassSubtle,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      borderWidth: theme.borders.hairline,
      color: theme.colors.textPrimary,
      minHeight: 50,
      paddingHorizontal: theme.spacing.md,
    },
  });
}

function useOnboardingStyles() {
  const { theme } = useAppTheme();
  return createStyles(theme);
}
