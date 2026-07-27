import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { MoonButton, MysticHeader, MysticScreen, MysticText } from '@/components/mystic';
import { useTopicDetail } from '@/features/topics/useTopics';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function NewQuestionPlaceholderScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ topicId?: string | string[] }>();
  const topicId = firstRouteParam(params.topicId);
  const { data: detail } = useTopicDetail(topicId);

  return (
    <MysticScreen maxWidth={760} scroll>
      <MysticHeader
        eyebrow={t('home.todayQuestions.title')}
        title={t('topics.detail.newQuestion')}
      />
      {detail ? (
        <MysticText>{t('home.questionManager.topic')}: {detail.topic.title}</MysticText>
      ) : null}
      <MysticText variant="muted">{t('home.questionManager.description')}</MysticText>
      <MoonButton label={t('common.back')} onPress={() => router.back()} variant="secondary" />
    </MysticScreen>
  );
}
