import { describe, expect, it } from 'vitest';

import { tarotCards } from '../../../domain/tarotCards';
import type { JournalData } from '../../../repositories/journalData';
import { MockJournalStore } from '../../../repositories/mockJournalStore';
import { CustomSpreadLimitError } from '../customSpreadRepository';
import { MockCustomSpreadRepository } from '../mockCustomSpreadRepository';
import { customSpreadSnapshot } from '../customSpreadTypes';

const userId = '10000000-0000-4000-8000-000000000001';

function seed(): JournalData {
  return {
    topics: [], question_templates: [], question_template_positions: [], question_tags: [],
    readings: [], reading_cards: [], reading_follow_ups: [], draw_sessions: [],
    custom_spreads: [], custom_spread_positions: [], tarot_cards: tarotCards,
  };
}

function store(user = userId) {
  let id = 0;
  let minute = 0;
  return new MockJournalStore(seed(), {
    user_id: user,
    create_id: (entity) => `${entity}-${++id}`,
    now: () => `2026-07-21T12:${String(minute++).padStart(2, '0')}:00.000Z`,
  });
}

function input(name: string, count = 1) {
  return {
    name,
    description: '说明',
    cardCount: count,
    reversalMode: 'dual' as const,
    deckMode: 'full' as const,
    positions: Array.from({ length: count }, (_, index) => ({
      positionIndex: index + 1,
      title: `牌位 ${index + 1}`,
      description: null,
      normalizedX: count === 1 ? 0.5 : index / (count - 1),
      normalizedY: 0.5,
      orientation: index % 2 === 0 ? ('portrait' as const) : ('landscape' as const),
      zIndex: index + 1,
    })),
  };
}

describe('MockCustomSpreadRepository', () => {
  it('atomically creates, updates, loads and deletes a spread with positions', async () => {
    const repository = new MockCustomSpreadRepository(store());
    const created = await repository.save(input('最初', 3));
    const updated = await repository.save({
      ...input('更新后', 2),
      id: created.id,
      expectedUpdatedAt: created.updatedAt,
      positions: input('ignored', 2).positions.map((position, index) => ({
        ...position,
        id: created.positions[index]?.id,
      })),
    });

    expect(updated.name).toBe('更新后');
    expect(updated.positions).toHaveLength(2);
    expect((await repository.get(created.id))?.positions[1]?.orientation).toBe('landscape');
    await repository.delete(created.id, updated.updatedAt);
    expect(await repository.get(created.id)).toBeNull();
  });

  it('enforces ten templates per user while another user has an independent allowance', async () => {
    const first = new MockCustomSpreadRepository(store());
    for (let index = 1; index <= 10; index += 1) await first.save(input(`牌阵 ${index}`));
    await expect(first.save(input('第十一个'))).rejects.toBeInstanceOf(CustomSpreadLimitError);

    const second = new MockCustomSpreadRepository(
      store('20000000-0000-4000-8000-000000000002'),
    );
    await expect(second.save(input('另一个用户'))).resolves.toMatchObject({ name: '另一个用户' });
  });

  it('deleting a template cannot delete or mutate a historical Reading snapshot', async () => {
    const journal = store();
    const repository = new MockCustomSpreadRepository(journal);
    const spread = await repository.save(input('历史模板'));
    const snapshot = customSpreadSnapshot(spread);
    await journal.mutate((data) => {
      data.readings.push({
        id: 'reading-1', user_id: userId, topic_id: null, question_template_id: null,
        question_tag_id: null, question_text_snapshot: '问题', spread_id: null,
        custom_spread_id: spread.id, custom_spread_snapshot: snapshot,
        reading_at: '2026-07-21T12:00:00.000Z', reading_timezone: 'UTC',
        interpretation: null, reality_feedback: null, status: 'completed', is_favorite: false,
        created_at: '2026-07-21T12:00:00.000Z', updated_at: '2026-07-21T12:00:00.000Z',
      });
    });

    await repository.delete(spread.id);
    expect(journal.snapshot().readings[0]?.custom_spread_id).toBeNull();
    expect(journal.snapshot().readings[0]?.custom_spread_snapshot).toEqual(snapshot);
  });
});
