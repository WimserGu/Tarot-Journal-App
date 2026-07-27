import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import {
  EmptyMysticState,
  MoonButton,
  MysticScreen,
  MysticText,
  SectionLabel,
} from '@/components/mystic';
import type { QuestionTemplate } from '@/domain/types';
import { useAuth } from '@/features/auth/AuthProvider';
import { HomeFocusCard } from '@/features/home/components/HomeFocusCard';
import { HomeFocusPickerModal } from '@/features/home/components/HomeFocusPickerModal';
import { TodayQuestionDeck } from '@/features/home/components/TodayQuestionDeck';
import { TodayQuestionManagerModal } from '@/features/home/components/TodayQuestionManagerModal';
import { TopicSummaryCard } from '@/features/home/components/TopicSummaryCard';
import {
  buildHomeFocusPickerOptions,
  resolveHomeFocusModel,
} from '@/features/home/homeFocusModel';
import {
  DEFAULT_HOME_FOCUS_PREFERENCE,
  homeFocusUserKey,
} from '@/features/home/homeFocusPreference';
import { buildHomeData, formatHomeDate } from '@/features/home/homeData';
import { questionDrawRoute } from '@/features/questions/questionDrawMode';
import { useHomeFocusPreference } from '@/features/home/useHomeFocusPreference';
import { useHomeRepositoryData } from '@/features/home/useHomeRepositoryData';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage } from '@/i18n/languagePreference';

export default function HomeScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  const { mode: authMode, session } = useAuth();
  const [now] = useState(() => new Date());
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const homeRepository = useHomeRepositoryData();
  const [questionManagerOpen, setQuestionManagerOpen] = useState(false);
  const [focusPickerOpen, setFocusPickerOpen] = useState(false);
  const [questionDeckSwipeActive, setQuestionDeckSwipeActive] = useState(false);
  const [focusFallbackNotice, setFocusFallbackNotice] = useState<string | null>(null);
  const fallbackNoticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<QuestionTemplate | null>(null);
  const [templateOverrides, setTemplateOverrides] = useState<QuestionTemplate[]>([]);
  const questionTemplates = useMemo(
    () => [
      ...homeRepository.data.questionTemplates.map(
        (template) => templateOverrides.find((item) => item.id === template.id) ?? template,
      ),
      ...templateOverrides.filter(
        (template) =>
          !homeRepository.data.questionTemplates.some((item) => item.id === template.id),
      ),
    ],
    [homeRepository.data.questionTemplates, templateOverrides],
  );
  const homeData = buildHomeData({
    language,
    now,
    time_zone: timeZone,
    topics: homeRepository.data.topics,
    question_templates: questionTemplates,
    readings: homeRepository.data.readings,
    reading_cards: homeRepository.data.readingCards,
    tarot_cards: homeRepository.data.tarotCards,
  });
  const focusInput = useMemo(
    () => ({
      language,
      now,
      time_zone: timeZone,
      topics: homeRepository.data.topics,
      question_templates: questionTemplates,
      readings: homeRepository.data.readings,
      reading_cards: homeRepository.data.readingCards,
      tarot_cards: homeRepository.data.tarotCards,
    }),
    [
      homeRepository.data.readingCards,
      homeRepository.data.readings,
      homeRepository.data.tarotCards,
      homeRepository.data.topics,
      language,
      now,
      questionTemplates,
      timeZone,
    ],
  );
  const focusUserKey = homeFocusUserKey(authMode, session?.user.id);
  const {
    error: focusPreferenceError,
    loading: focusPreferenceLoading,
    preference: selectedFocusPreference,
    save: saveFocusPreference,
  } = useHomeFocusPreference(focusUserKey);
  const focusModel = useMemo(
    () => resolveHomeFocusModel(selectedFocusPreference, focusInput),
    [focusInput, selectedFocusPreference],
  );
  const focusPickerOptions = useMemo(
    () => buildHomeFocusPickerOptions(focusInput, language),
    [focusInput, language],
  );

  useEffect(() => {
    if (
      homeRepository.loading ||
      homeRepository.error ||
      focusPreferenceLoading ||
      !focusModel.fallbackReason
    ) {
      return;
    }
    void saveFocusPreference(DEFAULT_HOME_FOCUS_PREFERENCE);
    if (focusModel.fallbackReason === 'favorite-reading-unavailable') {
      setFocusFallbackNotice(t('home.focus.favoriteFallback'));
      if (fallbackNoticeTimer.current) clearTimeout(fallbackNoticeTimer.current);
      fallbackNoticeTimer.current = setTimeout(() => setFocusFallbackNotice(null), 3200);
    }
  }, [
    focusModel.fallbackReason,
    focusPreferenceLoading,
    homeRepository.error,
    homeRepository.loading,
    saveFocusPreference,
    t,
  ]);

  useEffect(
    () => () => {
      if (fallbackNoticeTimer.current) clearTimeout(fallbackNoticeTimer.current);
    },
    [],
  );

  return (
    <MysticScreen
      bottomSafeArea={false}
      directionalLockEnabled
      scroll
      scrollEnabled={!questionDeckSwipeActive}
    >
      <View style={{ gap: theme.spacing.xs }}>
        <MysticText style={{ color: theme.colors.primarySoft }} variant="caption">
          {formatHomeDate(now, timeZone, language)} · {t('home.journalLabel')}
        </MysticText>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.spacing.sm }}>
          <MysticText style={{ flex: 1 }} variant="display">
            {homeData.greeting}
          </MysticText>
          <Ionicons color={theme.colors.warm} name="moon" size={28} />
        </View>
        <MysticText variant="caption">{t('home.subtitle')}</MysticText>
      </View>

      <View style={{ gap: theme.spacing.md }}>
        <View
          style={{
            alignItems: 'flex-end',
            flexDirection: 'row',
            gap: theme.spacing.md,
            justifyContent: 'space-between',
          }}
        >
          <SectionLabel
            description={t('home.focus.description')}
            title={t('home.focus.title')}
          />
          <Pressable
            accessibilityLabel={t('home.focus.settingsAccessibility')}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setFocusPickerOpen(true)}
            style={({ pressed }) => ({
              alignItems: 'center',
              backgroundColor: theme.colors.glass,
              borderColor: theme.colors.glassBorder,
              borderRadius: theme.radii.pill,
              borderWidth: 1,
              height: 42,
              justifyContent: 'center',
              opacity: pressed ? theme.opacity.pressed : 1,
              width: 42,
            })}
          >
            <Ionicons color={theme.colors.primarySoft} name="ellipsis-horizontal" size={22} />
          </Pressable>
        </View>
        <HomeFocusCard
          error={homeRepository.error}
          loading={homeRepository.loading || focusPreferenceLoading}
          model={focusModel}
          onOpenReading={(readingId) =>
            router.push({ pathname: '/readings/[readingId]', params: { readingId } })
          }
          onOpenTopic={(topicId) =>
            router.push({ pathname: '/topics/[topicId]', params: { topicId } })
          }
          onRetry={() => void homeRepository.reload()}
          onStartDailyQuestion={(questionTemplateId, topicId, questionText, drawMode) =>
            router.push({
              pathname: questionDrawRoute(drawMode),
              params: { questionTemplateId, questionText, topicId },
            })
          }
          onStartDraw={(topicId) =>
            router.push(
              topicId
                ? { pathname: '/draw', params: { topicId } }
                : ('/draw' as Href),
            )
          }
          timeZone={timeZone}
        />
        {focusFallbackNotice ? (
          <MysticText accessibilityLiveRegion="polite" variant="caption">
            {focusFallbackNotice}
          </MysticText>
        ) : null}
        {focusPreferenceError ? (
          <MysticText style={{ color: theme.colors.danger }} variant="caption">
            {focusPreferenceError}
          </MysticText>
        ) : null}
      </View>

      <View style={{ gap: theme.spacing.md }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: theme.spacing.sm,
            justifyContent: 'center',
          }}
        >
          <MoonButton label={t('home.actions.drawNow')} onPress={() => router.push('/draw' as Href)} />
          <MoonButton
            label={t('home.actions.manualEntry')}
            onPress={() => router.push('/readings/new')}
            variant="secondary"
          />
        </View>
      </View>

      <View style={{ gap: theme.spacing.md }}>
        <View style={{ gap: theme.spacing.xs }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.spacing.sm }}>
            <MysticText variant="sectionTitle">{t('home.todayQuestions.title')}</MysticText>
            <Pressable
              accessibilityLabel={t('home.todayQuestions.addAccessibility')}
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                setEditingQuestion(null);
                setQuestionManagerOpen(true);
              }}
              style={({ pressed }) => ({
                alignItems: 'center',
                backgroundColor: theme.colors.glass,
                borderColor: theme.colors.glassBorder,
                borderRadius: theme.radii.pill,
                borderWidth: 1,
                height: 32,
                justifyContent: 'center',
                opacity: pressed ? theme.opacity.pressed : 1,
                width: 32,
              })}
            >
              <Ionicons color={theme.icons.primary} name="add" size={21} />
            </Pressable>
          </View>
          <MysticText variant="caption">{t('home.todayQuestions.description')}</MysticText>
        </View>
        {homeRepository.loading ? (
          <MysticText variant="caption">{t('home.todayQuestions.loading')}</MysticText>
        ) : null}
        {homeRepository.error ? <MysticText>{homeRepository.error}</MysticText> : null}
        {homeData.today_questions.length > 0 ? (
          <TodayQuestionDeck
            onEdit={(question) => {
              setEditingQuestion(question.question_template);
              setQuestionManagerOpen(true);
            }}
            onStart={(question) => {
              router.push({
                pathname: questionDrawRoute(question.question_template.draw_mode),
                params: {
                  topicId: question.topic.id,
                  questionTemplateId: question.question_template.id,
                  questionText: question.question_template.question_text,
                },
              });
            }}
            onSwipeActiveChange={setQuestionDeckSwipeActive}
            questions={homeData.today_questions}
            timeZone={timeZone}
          />
        ) : !homeRepository.loading && !homeRepository.error ? (
          <EmptyMysticState
            actionLabel={t('home.todayQuestions.add')}
            description={t('home.todayQuestions.emptyDescription')}
            onAction={() => setQuestionManagerOpen(true)}
            title={t('home.todayQuestions.emptyTitle')}
          />
        ) : null}
      </View>

      <View style={{ gap: theme.spacing.md }}>
        <SectionLabel
          description={t('home.topics.description')}
          title={t('home.topics.title')}
        />
        {homeData.topics.length > 0 ? (
          homeData.topics.slice(0, 4).map((summary) => (
            <TopicSummaryCard
              key={summary.topic.id}
              summary={summary}
              timeZone={timeZone}
              onPress={() =>
                router.push({
                  pathname: '/topics/[topicId]',
                  params: { topicId: summary.topic.id },
                })
              }
            />
          ))
        ) : (
          <EmptyMysticState
            actionLabel={t('home.topics.create')}
            description={t('home.topics.emptyDescription')}
            onAction={() => router.push('/topics')}
            title={t('home.topics.emptyTitle')}
          />
        )}
      </View>

      <TodayQuestionManagerModal
        editing={editingQuestion}
        onClose={() => setQuestionManagerOpen(false)}
        onSaved={(template) => {
          setTemplateOverrides((current) => [
            ...current.filter((item) => item.id !== template.id),
            template,
          ]);
          void homeRepository.reload();
        }}
        topics={homeRepository.data.topics.filter((topic) => topic.archived_at === null)}
        visible={questionManagerOpen}
      />
      <HomeFocusPickerModal
        current={selectedFocusPreference}
        onClose={() => setFocusPickerOpen(false)}
        onSelect={(preference) => {
          setFocusPickerOpen(false);
          void saveFocusPreference(preference);
        }}
        options={focusPickerOptions}
        visible={focusPickerOpen}
      />
    </MysticScreen>
  );
}
