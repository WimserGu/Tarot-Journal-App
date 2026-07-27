import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation();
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
        if (active) setError(t('home.errors.preferenceLoad'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [store, t, userKey]);

  const save = useCallback(
    async (next: HomeFocusPreference) => {
      setPreference(next);
      setError(null);
      if (!userKey) return;
      try {
        await store.save(userKey, next);
      } catch {
        setError(t('home.errors.preferenceSave'));
      }
    },
    [store, t, userKey],
  );

  return { error, loading, preference, save };
}
