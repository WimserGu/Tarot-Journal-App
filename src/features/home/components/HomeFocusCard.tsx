import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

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
}: {
  buttonLabel: string;
  eyebrow: string;
  onPress: () => void;
  reading: RecentReadingSummary;
  showFavorite?: boolean;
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
          {formatHomeDate(reading.reading.reading_at, reading.reading.reading_timezone)} ·{' '}
          {reading.reading.status === 'draft' ? '草稿' : '正式记录'}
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
              name={card.name_zh}
              orientation={card.orientation}
              reversalVariant={card.reversalVariant}
              size="compact"
            />
          ))}
        </View>
      ) : (
        <MysticText variant="caption">这条记录暂时没有有效牌面。</MysticText>
      )}
      <MoonButton label={buttonLabel} onPress={onPress} />
    </>
  );
}

function contentForModel(
  content: HomeFocusContent,
  props: Omit<HomeFocusCardProps, 'error' | 'loading' | 'model' | 'onRetry'>,
) {
  if (content.kind === 'latest-reading') {
    return content.reading ? (
      <ReadingPreview
        buttonLabel="打开 Reading"
        eyebrow={`${content.reading.topic?.title ?? '自由记录'} · 最近一次记录`}
        onPress={() => props.onOpenReading(content.reading!.reading.id)}
        reading={content.reading}
      />
    ) : (
      <EmptyMysticState
        actionLabel="开始第一次抽牌"
        description="带着一个真实的问题进入牌桌，留下第一条长期记录。"
        onAction={() => props.onStartDraw()}
        title="还没有记录"
      />
    );
  }

  if (content.kind === 'daily-question') {
    return content.todayReading ? (
      <ReadingPreview
        buttonLabel="打开今日 Reading"
        eyebrow={`${content.topic.title} · 每日问题 · 今日已记录`}
        onPress={() => props.onOpenReading(content.todayReading!.reading.id)}
        reading={content.todayReading}
      />
    ) : (
      <>
        <FocusEyebrow>{`${content.topic.title} · 每日问题`}</FocusEyebrow>
        <MysticText variant="pageTitle">
          {content.questionTemplate.question_text}
        </MysticText>
        <MysticText variant="caption">今天尚未针对这个固定问题保存正式记录。</MysticText>
        <MoonButton
          label="开始今日抽牌"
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
        <FocusEyebrow>长期议题</FocusEyebrow>
        <MysticText variant="pageTitle">{content.topic.title}</MysticText>
        <MysticText variant="caption">累计 {content.recordCount} 条正式记录</MysticText>
        {content.latestReading ? (
          <>
            <MysticText variant="cardTitle">
              最近：{content.latestReading.question_text}
            </MysticText>
            <MysticText variant="caption">
              {formatHomeDate(
                content.latestReading.reading.reading_at,
                props.timeZone,
              )}
            </MysticText>
            {content.latestReading.cards.length > 0 ? (
              <View style={{ alignItems: 'flex-start', flexDirection: 'row', gap: 12 }}>
                {content.latestReading.cards.slice(0, 3).map((card) => (
                  <TarotCardDisplay
                    cardId={card.tarot_card_id}
                    key={`${card.tarot_card_id}-${card.card_key}`}
                    name={card.name_zh}
                    orientation={card.orientation}
                    reversalVariant={card.reversalVariant}
                    size="compact"
                  />
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <MysticText variant="caption">这个议题还没有记录。</MysticText>
        )}
        <MoonButton
          label={content.latestReading ? '打开长期议题' : '为此议题抽牌'}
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
      buttonLabel="打开收藏 Reading"
      eyebrow={`${content.reading.topic?.title ?? '自由记录'} · 收藏记录`}
      onPress={() => props.onOpenReading(content.reading.reading.id)}
      reading={content.reading}
      showFavorite
    />
  );
}

export function HomeFocusCard(props: HomeFocusCardProps) {
  const { theme } = useAppTheme();
  return (
    <GlassPanel variant="elevated">
      {props.loading ? (
        <View style={{ alignItems: 'center', gap: theme.spacing.md, paddingVertical: theme.spacing.xl }}>
          <Ionicons color={theme.colors.moonlight} name="moon-outline" size={34} />
          <MysticText variant="caption">正在准备首页焦点…</MysticText>
        </View>
      ) : props.error ? (
        <EmptyMysticState
          actionLabel="重新加载"
          description={props.error}
          onAction={props.onRetry}
          title="暂时无法显示首页焦点"
        />
      ) : (
        contentForModel(props.model.content, props)
      )}
    </GlassPanel>
  );
}
