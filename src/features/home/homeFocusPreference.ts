import AsyncStorage from '@react-native-async-storage/async-storage';

export type HomeFocusMode =
  | 'latest-reading'
  | 'daily-question'
  | 'pinned-topic'
  | 'pinned-reading';

export type HomeFocusPreference =
  | { mode: 'latest-reading' }
  | { mode: 'daily-question'; questionTemplateId: string }
  | { mode: 'pinned-topic'; topicId: string }
  | { mode: 'pinned-reading'; readingId: string };

export const DEFAULT_HOME_FOCUS_PREFERENCE: HomeFocusPreference = {
  mode: 'latest-reading',
};

export interface HomeFocusPreferenceStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface HomeFocusPreferenceStore {
  load(userKey: string): Promise<HomeFocusPreference>;
  save(userKey: string, preference: HomeFocusPreference): Promise<void>;
}

const HOME_FOCUS_PREFERENCE_PREFIX = '@tarot-journal/home-focus';

function preferenceStorageKey(userKey: string): string {
  return `${HOME_FOCUS_PREFERENCE_PREFIX}:${encodeURIComponent(userKey)}`;
}

export function parseHomeFocusPreference(value: string | null): HomeFocusPreference {
  if (!value) return DEFAULT_HOME_FOCUS_PREFERENCE;
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null || !('mode' in parsed)) {
      return DEFAULT_HOME_FOCUS_PREFERENCE;
    }
    const record = parsed as Record<string, unknown>;
    const questionTemplateId = record.questionTemplateId;
    const topicId = record.topicId;
    const readingId = record.readingId;
    if (record.mode === 'latest-reading') return DEFAULT_HOME_FOCUS_PREFERENCE;
    if (
      record.mode === 'daily-question' &&
      typeof questionTemplateId === 'string' &&
      questionTemplateId.trim().length > 0
    ) {
      return { mode: record.mode, questionTemplateId };
    }
    if (
      record.mode === 'pinned-topic' &&
      typeof topicId === 'string' &&
      topicId.trim().length > 0
    ) {
      return { mode: record.mode, topicId };
    }
    if (
      record.mode === 'pinned-reading' &&
      typeof readingId === 'string' &&
      readingId.trim().length > 0
    ) {
      return { mode: record.mode, readingId };
    }
  } catch {
    // Invalid local data safely falls back to the product default.
  }
  return DEFAULT_HOME_FOCUS_PREFERENCE;
}

export function createHomeFocusPreferenceStore(
  storage: HomeFocusPreferenceStorage,
): HomeFocusPreferenceStore {
  return {
    async load(userKey) {
      return parseHomeFocusPreference(await storage.getItem(preferenceStorageKey(userKey)));
    },
    async save(userKey, preference) {
      await storage.setItem(preferenceStorageKey(userKey), JSON.stringify(preference));
    },
  };
}

export const homeFocusPreferenceStore = createHomeFocusPreferenceStore(AsyncStorage);

export function homeFocusUserKey(
  mode: 'local' | 'supabase',
  authenticatedUserId: string | null | undefined,
): string | null {
  if (mode === 'local') return 'local-development';
  return authenticatedUserId?.trim() || null;
}
