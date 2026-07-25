import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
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

export default function HomeScreen() {
  const router = useRouter();
  const { theme } = useAppTheme();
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
    () => buildHomeFocusPickerOptions(focusInput),
    [focusInput],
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
      setFocusFallbackNotice('原收藏记录已不可用，已恢复为最近一次记录');
      if (fallbackNoticeTimer.current) clearTimeout(fallbackNoticeTimer.current);
      fallbackNoticeTimer.current = setTimeout(() => setFocusFallbackNotice(null), 3200);
    }
  }, [
    focusModel.fallbackReason,
    focusPreferenceLoading,
    homeRepository.error,
    homeRepository.loading,
    saveFocusPreference,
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
          {formatHomeDate(now, timeZone)} · MOONLIGHT JOURNAL
        </MysticText>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.spacing.sm }}>
          <MysticText style={{ flex: 1 }} variant="display">
            {homeData.greeting}
          </MysticText>
          <Ionicons color={theme.colors.warm} name="moon" size={28} />
        </View>
        <MysticText variant="caption">慢一点，听见此刻真正值得记录的事。</MysticText>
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
            description="选择此刻最值得持续看见的 Journal 线索。"
            title="首页焦点"
          />
          <Pressable
            accessibilityLabel="设置首页卡片"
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
          <MoonButton label="立刻抽牌" onPress={() => router.push('/draw' as Href)} />
          <MoonButton
            label="手动录入实体牌"
            onPress={() => router.push('/readings/new')}
            variant="secondary"
          />
        </View>
      </View>

      <View style={{ gap: theme.spacing.md }}>
        <View style={{ gap: theme.spacing.xs }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.spacing.sm }}>
            <MysticText variant="sectionTitle">今日固定问题</MysticText>
            <Pressable
              accessibilityLabel="添加固定问题"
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
          <MysticText variant="caption">重复的问题，会逐渐形成属于你的观察轨迹。</MysticText>
        </View>
        {homeRepository.loading ? (
          <MysticText variant="caption">正在加载固定问题…</MysticText>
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
            actionLabel="添加固定问题"
            description="可以从“今日日运如何？”开始，也可以写下你真正想长期追踪的问题。"
            onAction={() => setQuestionManagerOpen(true)}
            title="今天没有固定问题"
          />
        ) : null}
      </View>

      <View style={{ gap: theme.spacing.md }}>
        <SectionLabel description="按长期议题回看重复出现的牌与现实反馈。" title="长期议题" />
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
            actionLabel="创建长期议题"
            description="Topic 会把不同日期的 Reading 放进同一条观察线索。"
            onAction={() => router.push('/topics')}
            title="还没有长期议题"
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
