import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TopicListItem } from '../topics/topicRepository';
import { statisticsRepository, type StatisticsRepository } from './statisticsRepository';
import type { StatisticsReading } from './statisticsTypes';

export function useStatisticsData(repository: StatisticsRepository = statisticsRepository) {
  const { t } = useTranslation();
  const [readings, setReadings] = useState<StatisticsReading[]>([]);
  const [topics, setTopics] = useState<TopicListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextReadings, nextTopics] = await Promise.all([
        repository.listReadings(),
        repository.listTopics(),
      ]);
      setReadings(nextReadings);
      setTopics(nextTopics);
    } catch {
      setError(t('insights.loadError'));
    } finally {
      setLoading(false);
    }
  }, [repository, t]);
  useEffect(() => {
    void load();
    return repository.subscribe(() => void load());
  }, [load, repository]);
  return { readings, topics, loading, error, reload: load };
}
