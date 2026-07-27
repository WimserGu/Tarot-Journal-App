import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { MysticHeader, MysticScreen } from '@/components/mystic';
import { TopicForm } from '@/features/topics/components/TopicForm';
import { topicRepository } from '@/repositories/repositoryFactory';
import type { TopicFormValues } from '@/features/topics/topicSchema';

const initialValues: TopicFormValues = {
  name: '',
  description: '',
  icon: 'book',
  isPinned: false,
};

export default function CreateTopicScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const createTopic = async (values: TopicFormValues) => {
    setSubmitError(null);

    try {
      const topic = await topicRepository.createTopic(values);
      router.replace({ pathname: '/topics/[topicId]', params: { topicId: topic.id } });
    } catch {
      setSubmitError(t('topics.create.error'));
    }
  };

  return (
    <MysticScreen scroll maxWidth={760}>
      <MysticHeader
        eyebrow={t('topics.create.eyebrow')}
        title={t('topics.create.title')}
        subtitle={t('topics.create.subtitle')}
        onBack={() => router.back()}
      />
      <TopicForm
        initialValues={initialValues}
        onSubmit={createTopic}
        submitError={submitError}
        submitLabel={t('topics.create.submit')}
      />
    </MysticScreen>
  );
}
