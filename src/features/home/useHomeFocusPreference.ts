import { useCallback, useEffect, useState } from 'react';

import {
  DEFAULT_HOME_FOCUS_PREFERENCE,
  homeFocusPreferenceStore,
  type HomeFocusPreference,
  type HomeFocusPreferenceStore,
} from './homeFocusPreference';

export function useHomeFocusPreference(
  userKey: string | null,
  store: HomeFocusPreferenceStore = homeFocusPreferenceStore,
) {
  const [preference, setPreference] = useState<HomeFocusPreference>(
    DEFAULT_HOME_FOCUS_PREFERENCE,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setPreference(DEFAULT_HOME_FOCUS_PREFERENCE);
    setError(null);
    if (!userKey) {
      setLoading(false);
      return () => {
        active = false;
      };
    }
    setLoading(true);
    void store
      .load(userKey)
      .then((stored) => {
        if (active) setPreference(stored);
      })
      .catch(() => {
        if (active) setError('暂时无法读取首页显示偏好。');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [store, userKey]);

  const save = useCallback(
    async (next: HomeFocusPreference) => {
      setPreference(next);
      setError(null);
      if (!userKey) return;
      try {
        await store.save(userKey, next);
      } catch {
        setError('首页显示偏好暂时无法保存。');
      }
    },
    [store, userKey],
  );

  return { error, loading, preference, save };
}
