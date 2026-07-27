import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import {
  EmptyMysticState,
  GlassPanel,
  MoonButton,
  MysticText,
} from '@/components/mystic';
import type { QuestionDrawMode } from '@/domain/types';
import { TarotCardDisplay } from '@/features/draw/components/TarotCardDisplay';
import type { HomeFocusContent, HomeFocusModel } from '@/features/home/homeFocusModel';
import { formatHomeDate, type RecentReadingSummary } from '@/features/home/homeData';
import { useAppTheme } from '@/theme/useAppTheme';
import { normalizeLanguage, type AppLanguage } from '@/i18n/languagePreference';
import { readingCopyCardName } from '@/features/draw/copyReadingPrompt';

type HomeFocusCardProps = {
  error: string | null;
  loading: boolean;
  model: HomeFocusModel;
  onOpenReading: (readingId: string) => void;
  onOpenTopic: (topicId: string) => void;
  onRetry: () => void;
  onStartDailyQuestion: (
    questionTemplateId: string,
    topicId: string,
    questionText: string,
    drawMode: QuestionDrawMode,
  ) => void;
  onStartDraw: (topicId?: string) => void;
  timeZone: string;
};

function FocusEyebrow({ children }: { children: string }) {
  const { theme } = useAppTheme();
  return (
    <MysticText style={{ color: theme.colors.warm }} variant="caption">
      {children}
    </MysticText>
  );
}

function ReadingPreview({
  buttonLabel,
  eyebrow,
  onPress,
  reading,
  showFavorite = false,
  language,
  t,
}: {
  buttonLabel: string;
  eyebrow: string;
  onPress: () => void;
  reading: RecentReadingSummary;
  showFavorite?: boolean;
  language: AppLanguage;
  t: TFunction;
}) {
  const { theme } = useAppTheme();
  return (
    <>
      <View style={{ gap: theme.spacing.xs }}>
        <MysticText style={{ color: theme.colors.warm }} variant="caption">
          {showFavorite ? '★ ' : ''}
          {eyebrow}
        </MysticText>
        <MysticText variant="pageTitle">{reading.question_text}</MysticText>
        <MysticText variant="caption">
          {formatHomeDate(
            reading.reading.reading_at,
            reading.reading.reading_timezone,
            language,
          )}{' '}
          ·{' '}
          {t(
            reading.reading.status === 'draft'
              ? 'home.focus.draft'
              : 'home.focus.saved',
          )}
        </MysticText>
      </View>
      {reading.cards.length > 0 ? (
        <View
          style={{
            alignItems: 'flex-start',
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: theme.spacing.md,
            justifyContent: 'center',
          }}
        >
          {reading.cards.slice(0, 3).map((card) => (
            <TarotCardDisplay
              cardId={card.tarot_card_id}
              key={`${card.tarot_card_id}-${card.card_key}`}
              name={readingCopyCardName(card, language)}
              orientation={card.orientation}
              reversalVariant={card.reversalVariant}
              size="compact"
            />
          ))}
        </View>
      ) : (
        <MysticText variant="caption">{t('home.focus.noCards')}</MysticText>
      )}
      <MoonButton label={buttonLabel} onPress={onPress} />
    </>
  );
}

function contentForModel(
  content: HomeFocusContent,
  props: Omit<HomeFocusCardProps, 'error' | 'loading' | 'model' | 'onRetry'>,
  t: TFunction,
  language: AppLanguage,
) {
  if (content.kind === 'latest-reading') {
    return content.reading ? (
      <ReadingPreview
        buttonLabel={t('home.focus.openReading')}
        eyebrow={t('home.focus.latestEyebrow', {
          topic: content.reading.topic?.title ?? t('home.focus.freeRecord'),
        })}
        language={language}
        onPress={() => props.onOpenReading(content.reading!.reading.id)}
        reading={content.reading}
        t={t}
      />
    ) : (
      <EmptyMysticState
        actionLabel={t('home.focus.firstDraw')}
        description={t('home.focus.firstDrawDescription')}
        onAction={() => props.onStartDraw()}
        title={t('home.focus.noRecords')}
      />
    );
  }

  if (content.kind === 'daily-question') {
    return content.todayReading ? (
      <ReadingPreview
        buttonLabel={t('home.focus.openTodayReading')}
        eyebrow={t('home.focus.dailyCompletedEyebrow', { topic: content.topic.title })}
        language={language}
        onPress={() => props.onOpenReading(content.todayReading!.reading.id)}
        reading={content.todayReading}
        t={t}
      />
    ) : (
      <>
        <FocusEyebrow>{t('home.focus.dailyEyebrow', { topic: content.topic.title })}</FocusEyebrow>
        <MysticText variant="pageTitle">
          {content.questionTemplate.question_text}
        </MysticText>
        <MysticText variant="caption">{t('home.focus.dailyPending')}</MysticText>
        <MoonButton
          label={t('home.focus.startTodayDraw')}
          onPress={() =>
            props.onStartDailyQuestion(
              content.questionTemplate.id,
              content.topic.id,
              content.questionTemplate.question_text,
              content.questionTemplate.draw_mode,
            )
          }
        />
      </>
    );
  }

  if (content.kind === 'pinned-topic') {
    return (
      <>
        <FocusEyebrow>{t('home.focus.topicEyebrow')}</FocusEyebrow>
        <MysticText variant="pageTitle">{content.topic.title}</MysticText>
        <MysticText variant="caption">
          {t('home.focus.recordCount', { count: content.recordCount })}
        </MysticText>
        {content.latestReading ? (
          <>
            <MysticText variant="cardTitle">
              {t('home.focus.latestQuestion', {
                question: content.latestReading.question_text,
              })}
            </MysticText>
            <MysticText variant="caption">
              {formatHomeDate(
                content.latestReading.reading.reading_at,
                props.timeZone,
                language,
              )}
            </MysticText>
            {content.latestReading.cards.length > 0 ? (
              <View style={{ alignItems: 'flex-start', flexDirection: 'row', gap: 12 }}>
                {content.latestReading.cards.slice(0, 3).map((card) => (
                  <TarotCardDisplay
                    cardId={card.tarot_card_id}
                    key={`${card.tarot_card_id}-${card.card_key}`}
                    name={readingCopyCardName(card, language)}
                    orientation={card.orientation}
                    reversalVariant={card.reversalVariant}
                    size="compact"
                  />
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <MysticText variant="caption">{t('home.focus.topicEmpty')}</MysticText>
        )}
        <MoonButton
          label={t(
            content.latestReading ? 'home.focus.openTopic' : 'home.focus.drawForTopic',
          )}
          onPress={() =>
            content.latestReading
              ? props.onOpenTopic(content.topic.id)
              : props.onStartDraw(content.topic.id)
          }
        />
      </>
    );
  }

  return (
    <ReadingPreview
      buttonLabel={t('home.focus.openFavorite')}
      eyebrow={t('home.focus.favoriteEyebrow', {
        topic: content.reading.topic?.title ?? t('home.focus.freeRecord'),
      })}
      language={language}
      onPress={() => props.onOpenReading(content.reading.reading.id)}
      reading={content.reading}
      showFavorite
      t={t}
    />
  );
}

export function HomeFocusCard(props: HomeFocusCardProps) {
  const { theme } = useAppTheme();
  const { i18n, t } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? 'en';
  return (
    <GlassPanel variant="elevated">
      {props.loading ? (
        <View style={{ alignItems: 'center', gap: theme.spacing.md, paddingVertical: theme.spacing.xl }}>
          <Ionicons color={theme.colors.moonlight} name="moon-outline" size={34} />
          <MysticText variant="caption">{t('home.focus.loading')}</MysticText>
        </View>
      ) : props.error ? (
        <EmptyMysticState
          actionLabel={t('home.focus.retry')}
          description={props.error}
          onAction={props.onRetry}
          title={t('home.focus.errorTitle')}
        />
      ) : (
        contentForModel(props.model.content, props, t, language)
      )}
    </GlassPanel>
  );
}
