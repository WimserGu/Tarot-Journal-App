import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { UUID } from '@/domain/types';

import { topicRepository } from '@/repositories/repositoryFactory';
import type { TopicDetail, TopicListItem, TopicRepository } from './topicRepository';

type ResourceState<T> = {
  data: T;
  is_loading: boolean;
  error_message: string | null;
};

export function useTopicList(repository: TopicRepository = topicRepository) {
  const { t } = useTranslation();
  const [state, setState] = useState<ResourceState<TopicListItem[]>>({
    data: [],
    is_loading: true,
    error_message: null,
  });

  const reload = useCallback(async () => {
    setState((current) => ({ ...current, is_loading: true, error_message: null }));

    try {
      const topics = await repository.listTopics();
      setState({ data: topics, is_loading: false, error_message: null });
    } catch {
      setState((current) => ({
        ...current,
        is_loading: false,
        error_message: t('topics.list.errorTitle'),
      }));
    }
  }, [repository, t]);

  useEffect(() => {
    void reload();

    return repository.subscribe(() => {
      void reload();
    });
  }, [repository, reload]);

  return { ...state, reload };
}

export function useTopicDetail(
  topicId: UUID | undefined,
  repository: TopicRepository = topicRepository,
) {
  const { t } = useTranslation();
  const [state, setState] = useState<ResourceState<TopicDetail | null>>({
    data: null,
    is_loading: true,
    error_message: null,
  });

  const reload = useCallback(async () => {
    if (!topicId) {
      setState({ data: null, is_loading: false, error_message: t('topics.edit.missingId') });
      return;
    }

    setState((current) => ({ ...current, is_loading: true, error_message: null }));

    try {
      const topicDetail = await repository.getTopicDetail(topicId);
      setState({ data: topicDetail, is_loading: false, error_message: null });
    } catch {
      setState((current) => ({
        ...current,
        is_loading: false,
        error_message: t('topics.edit.errorTitle'),
      }));
    }
  }, [repository, t, topicId]);

  useEffect(() => {
    void reload();

    return repository.subscribe(() => {
      void reload();
    });
  }, [repository, reload]);

  return { ...state, reload };
}
