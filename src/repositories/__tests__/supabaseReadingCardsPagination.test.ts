import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { SupabaseReadingRepository } from '../supabaseRepositories';

const now = '2026-12-28T00:00:00.000Z';
const topic = {
  id: 'topic',
  user_id: 'user',
  title: 'Topic',
  description: null,
  icon: 'book',
  is_pinned: false,
  archived_at: null,
  created_at: now,
  updated_at: now,
};
const reading = {
  id: 'reading',
  user_id: 'user',
  topic_id: 'topic',
  question_template_id: null,
  question_text_snapshot: 'Question',
  reading_at: now,
  reading_timezone: 'UTC',
  interpretation: null,
  reality_feedback: null,
  status: 'draft',
  is_favorite: false,
  created_at: now,
  updated_at: now,
};

describe('Supabase reading card pagination', () => {
  it('loads cards beyond the Supabase Data API row limit', async () => {
    const cards = Array.from({ length: 1001 }, (_, index) => ({
      id: `card-${index}`,
      user_id: 'user',
      reading_id: 'reading',
      tarot_card_id: index % 78,
      position_order: index + 1,
      position_name: null,
      orientation: 'upright',
      created_at: now,
      updated_at: now,
    }));
    const range = vi.fn((from: number, to: number) =>
      Promise.resolve({ data: cards.slice(from, to + 1), error: null }),
    );
    const fake = {
      auth: {
        getUser: vi.fn(async () => ({ data: { user: { id: 'user' } }, error: null })),
      },
      from: vi.fn((table: string) => ({
        select: vi.fn(() =>
          table === 'reading_cards'
            ? { range }
            : Promise.resolve({
                data: table === 'topics' ? [topic] : table === 'readings' ? [reading] : [],
                error: null,
              }),
        ),
      })),
    } as unknown as SupabaseClient;

    const detail = await new SupabaseReadingRepository(fake).getReadingDetail('reading');

    expect(detail?.cards).toHaveLength(1001);
    expect(range).toHaveBeenNthCalledWith(1, 0, 999);
    expect(range).toHaveBeenNthCalledWith(2, 1000, 1999);
  });
});
