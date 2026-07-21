import { describe, expect, it } from 'vitest';

import {
  createHomeFocusPreferenceStore,
  DEFAULT_HOME_FOCUS_PREFERENCE,
  homeFocusUserKey,
  parseHomeFocusPreference,
  type HomeFocusPreferenceStorage,
} from '../homeFocusPreference';

class MemoryStorage implements HomeFocusPreferenceStorage {
  readonly values = new Map<string, string>();

  async getItem(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }
}

describe('home focus preference', () => {
  it('defaults new users and invalid stored values to latest Reading', () => {
    expect(parseHomeFocusPreference(null)).toEqual(DEFAULT_HOME_FOCUS_PREFERENCE);
    expect(parseHomeFocusPreference('{broken')).toEqual(DEFAULT_HOME_FOCUS_PREFERENCE);
    expect(parseHomeFocusPreference(JSON.stringify({ mode: 'pinned-topic' }))).toEqual(
      DEFAULT_HOME_FOCUS_PREFERENCE,
    );
  });

  it('persists the selected source across store instances', async () => {
    const storage = new MemoryStorage();
    await createHomeFocusPreferenceStore(storage).save('user-1', {
      mode: 'daily-question',
      questionTemplateId: 'question-1',
    });

    expect(await createHomeFocusPreferenceStore(storage).load('user-1')).toEqual({
      mode: 'daily-question',
      questionTemplateId: 'question-1',
    });
  });

  it('isolates preferences between accounts and local development', async () => {
    const storage = new MemoryStorage();
    const store = createHomeFocusPreferenceStore(storage);
    await store.save('user-1', { mode: 'pinned-topic', topicId: 'topic-1' });
    await store.save('user-2', { mode: 'pinned-reading', readingId: 'reading-2' });

    expect(await store.load('user-1')).toEqual({
      mode: 'pinned-topic',
      topicId: 'topic-1',
    });
    expect(await store.load('user-2')).toEqual({
      mode: 'pinned-reading',
      readingId: 'reading-2',
    });
    expect(homeFocusUserKey('local', null)).toBe('local-development');
    expect(homeFocusUserKey('supabase', 'user-1')).toBe('user-1');
    expect(homeFocusUserKey('supabase', null)).toBeNull();
  });

  it('replaces the whole preference so old mode IDs do not leak across switches', async () => {
    const storage = new MemoryStorage();
    const store = createHomeFocusPreferenceStore(storage);
    await store.save('user-1', {
      mode: 'daily-question',
      questionTemplateId: 'question-1',
    });
    await store.save('user-1', { mode: 'pinned-topic', topicId: 'topic-2' });
    await store.save('user-1', DEFAULT_HOME_FOCUS_PREFERENCE);

    expect(await store.load('user-1')).toEqual(DEFAULT_HOME_FOCUS_PREFERENCE);
    expect([...storage.values.values()][0]).toBe('{"mode":"latest-reading"}');
  });
});
