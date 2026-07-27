import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UUID } from '../../domain/types';
import { followUpRepository } from '../../repositories/repositoryFactory';
import type { FollowUpRepository } from './followUpRepository';
import type {
  FollowUpListFilter,
  FollowUpPendingFilter,
  ReadingFollowUpDetail,
  ReadingFollowUpListItem,
} from './followUpTypes';

export function usePendingFollowUps(
  filter: FollowUpPendingFilter,
  repository: FollowUpRepository = followUpRepository,
) {
  const { t } = useTranslation();
  const { limit, now, timezone } = filter;
  const [items, setItems] = useState<ReadingFollowUpListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await repository.listPending({ limit, now, timezone }));
      setError(null);
    } catch {
      setError(t('followUps.common.loadError'));
    } finally {
      setLoading(false);
    }
  }, [limit, now, repository, t, timezone]);
  useEffect(() => {
    void load();
    return repository.subscribe(() => void load());
  }, [load, repository]);
  return { items, loading, error, reload: load };
}

export function useFollowUpList(
  filter: FollowUpListFilter,
  repository: FollowUpRepository = followUpRepository,
) {
  const { t } = useTranslation();
  const { status } = filter;
  const [items, setItems] = useState<ReadingFollowUpListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await repository.listFollowUps({ status }));
      setError(null);
    } catch {
      setError(t('followUps.common.loadError'));
    } finally {
      setLoading(false);
    }
  }, [repository, status, t]);
  useEffect(() => {
    void load();
    return repository.subscribe(() => void load());
  }, [load, repository]);
  return { items, loading, error, reload: load };
}

export function useFollowUpDetail(
  id: UUID | undefined,
  repository: FollowUpRepository = followUpRepository,
) {
  const { t } = useTranslation();
  const [data, setData] = useState<ReadingFollowUpDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!id) {
      setLoading(false);
      setError(t('followUps.common.missingId'));
      return;
    }
    setLoading(true);
    try {
      setData(await repository.getFollowUp(id));
      setError(null);
    } catch {
      setError(t('followUps.common.loadError'));
    } finally {
      setLoading(false);
    }
  }, [id, repository, t]);
  useEffect(() => {
    void load();
    return repository.subscribe(() => void load());
  }, [load, repository]);
  return { data, loading, error, reload: load };
}

export function useReadingFollowUps(
  readingId: UUID | undefined,
  repository: FollowUpRepository = followUpRepository,
) {
  const [items, setItems] = useState<Awaited<ReturnType<FollowUpRepository['listForReading']>>>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!readingId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setItems(await repository.listForReading(readingId));
    setLoading(false);
  }, [readingId, repository]);
  useEffect(() => {
    void load();
    return repository.subscribe(() => void load());
  }, [load, repository]);
  return { items, loading, reload: load };
}
