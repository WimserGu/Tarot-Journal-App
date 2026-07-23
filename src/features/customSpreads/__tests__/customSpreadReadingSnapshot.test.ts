import { describe, expect, it } from 'vitest';

import { DEMO_USER_ID, MOCK_TOPIC_IDS } from '../../../domain/mockData';
import { tarotCards } from '../../../domain/tarotCards';
import { journalSeedData, MockJournalStore } from '../../../repositories/mockJournalStore';
import { MockReadingRepository } from '../../readings/mockReadingRepository';
import { MockCustomSpreadRepository } from '../mockCustomSpreadRepository';
import { customSpreadSnapshot } from '../customSpreadTypes';

describe('custom spread Reading snapshot', () => {
  it('uses reading_cards as results and keeps template structure immutable after editing', async () => {
    let id = 0;
    let minute = 0;
    const store = new MockJournalStore(journalSeedData, {
      user_id: DEMO_USER_ID,
      create_id: (entity) => `${entity}-${++id}`,
      now: () => `2026-07-21T13:${String(minute++).padStart(2, '0')}:00.000Z`,
    });
    const spreads = new MockCustomSpreadRepository(store);
    const readings = new MockReadingRepository(store);
    const spread = await spreads.save({
      name: '历史名称', description: '历史说明', cardCount: 1, reversalMode: 'dual', deckMode: 'full',
      positions: [{ positionIndex: 1, title: '对方的想法', description: '如何看待关系',
        normalizedX: 0.5, normalizedY: 0.5, orientation: 'portrait', zIndex: 1 }],
    });
    const snapshot = customSpreadSnapshot(spread);
    const reading = await readings.createReading({
      topic_id: MOCK_TOPIC_IDS.relationship, question_template_id: null,
      temporary_question: '关系会如何发展？', reading_at: '2026-07-21T13:00:00.000Z',
      reading_timezone: 'UTC', interpretation: null, status: 'completed', spread_id: null,
      custom_spread_id: spread.id, custom_spread_snapshot: snapshot,
      cards: [{ tarot_card_id: tarotCards[0]!.id, position_name: null, orientation: 'upright',
        position_order: 1, spreadPositionId: spread.positions[0]!.id, reversalVariant: null,
        source: 'manual', drawSessionId: null }],
    });

    await spreads.save({
      name: '新名称', description: null, cardCount: 1, reversalMode: 'standard', deckMode: 'major',
      id: spread.id, expectedUpdatedAt: spread.updatedAt,
      positions: [{ ...spread.positions[0]!, title: '新牌位' }],
    });
    const detail = await readings.getReadingDetail(reading.id);
    expect(detail?.reading.custom_spread_snapshot).toEqual(snapshot);
    expect(detail?.cards[0]?.reading_card).toMatchObject({
      tarot_card_id: tarotCards[0]!.id,
      position_name: '对方的想法',
    });
  });
});
