import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  EmptyMysticState,
  MysticHeader,
  MysticScreen,
  MysticText as Text,
} from '@/components/mystic';
import { TopicForm } from '@/features/topics/components/TopicForm';
import { topicRepository } from '@/repositories/repositoryFactory';
import type { TopicFormValues } from '@/features/topics/topicSchema';
import { useTopicDetail } from '@/features/topics/useTopics';

function firstRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function EditTopicScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ topicId?: string | string[] }>();
  const topicId = firstRouteParam(params.topicId);
  const {
    data: detail,
    error_message: errorMessage,
    is_loading: isLoading,
    reload,
  } = useTopicDetail(topicId);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const updateTopic = async (values: TopicFormValues) => {
    if (!topicId) {
      setSubmitError(t('topics.edit.missingId'));
      return;
    }

    setSubmitError(null);

    try {
      await topicRepository.updateTopic(topicId, values);
      router.replace({ pathname: '/topics/[topicId]', params: { topicId } });
    } catch {
      setSubmitError(t('topics.edit.saveError'));
    }
  };

  if (isLoading) {
    return (
      <MysticScreen>
        <Text variant="muted">{t('topics.edit.loading')}</Text>
      </MysticScreen>
    );
  }

  if (errorMessage) {
    return (
      <MysticScreen>
        <EmptyMysticState
          title={t('topics.edit.errorTitle')}
          description={errorMessage}
          actionLabel={t('topics.edit.retry')}
          onAction={() => void reload()}
        />
      </MysticScreen>
    );
  }

  if (!detail) {
    return (
      <MysticScreen>
        <EmptyMysticState
          title={t('topics.edit.missingTitle')}
          description={t('topics.edit.missingDescription')}
          actionLabel={t('topics.edit.back')}
          onAction={() => router.replace('/topics')}
        />
      </MysticScreen>
    );
  }

  const initialValues: TopicFormValues = {
    name: detail.topic.title,
    description: detail.topic.description ?? '',
    icon: detail.topic.icon,
    isPinned: detail.topic.is_pinned,
  };

  return (
    <MysticScreen scroll maxWidth={760}>
      <MysticHeader
        eyebrow={t('topics.edit.eyebrow')}
        title={t('topics.edit.title')}
        subtitle={t('topics.edit.subtitle')}
        onBack={() => router.back()}
      />
      <TopicForm
        initialValues={initialValues}
        onSubmit={updateTopic}
        submitError={submitError}
        submitLabel={t('topics.edit.submit')}
      />
    </MysticScreen>
  );
}
