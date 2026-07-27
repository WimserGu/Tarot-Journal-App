import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { reviewRepository } from '../../repositories/repositoryFactory';
import type { ReviewListItem, ReviewType } from './reviewTypes';

export function useReviewList(reviewType?: ReviewType) {
  const { t } = useTranslation();
  const [reviews, setReviews] = useState<ReviewListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setReviews(await reviewRepository.listReviews({ reviewType }));
      setError(null);
    } catch {
      setError(t('reviews.errors.list'));
    } finally {
      setLoading(false);
    }
  }, [reviewType, t]);
  useEffect(() => {
    void load();
    return reviewRepository.subscribe(() => void load());
  }, [load]);
  return { reviews, loading, error };
}
