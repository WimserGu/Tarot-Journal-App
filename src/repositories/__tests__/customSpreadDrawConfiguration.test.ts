import { describe, expect, it } from 'vitest';

import type { DrawSession } from '../../features/draw/drawTypes';
import { MockDrawSessionRepository } from '../../features/draw/mockDrawSessionRepository';
import { journalSeedData, MockJournalStore } from '../mockJournalStore';
import { drawConfigurationRow } from '../supabaseDrawSessionRepository';
import { mapDrawSessionRow } from '../supabaseMappers';

const snapshot = {
  sourceSpreadId: '10000000-0000-4000-8000-000000000001', name: '关系牌阵', description: null,
  cardCount: 1, reversalMode: 'dual' as const, deckMode: 'full' as const,
  positions: [{ sourcePositionId: '20000000-0000-4000-8000-000000000002', positionIndex: 1,
    title: '核心', description: null, normalizedX: 0.5, normalizedY: 0.5,
    orientation: 'portrait' as const, zIndex: 1 }],
};

describe('custom spread DrawSession configuration', () => {
  it('round-trips the template id and snapshot while the database spread_id remains null', () => {
    const configuration: DrawSession['configuration'] = {
      cardCount: 1, spreadId: `custom:${snapshot.sourceSpreadId}`,
      spreadPositionIds: [snapshot.positions[0]!.sourcePositionId], reversalMode: 'dual',
      reversedProbability: 0.5, rightProbabilityWhenReversed: 0.5,
      customSpreadId: snapshot.sourceSpreadId, customSpreadSnapshot: snapshot,
    };
    const row = drawConfigurationRow({ configuration });
    const mapped = mapDrawSessionRow({
      id: '30000000-0000-4000-8000-000000000003', user_id: 'user-1',
      created_at: '2026-07-21T12:00:00.000Z', updated_at: '2026-07-21T12:00:00.000Z',
      spread_id: null, configuration: row, status: 'draft', linked_reading_id: null,
    });

    expect(mapped.spreadId).toBeNull();
    expect(mapped.configuration.customSpreadId).toBe(snapshot.sourceSpreadId);
    expect(mapped.configuration.customSpreadSnapshot).toEqual(snapshot);
  });

  it('creates a custom session through the existing draw repository without a built-in spread id', async () => {
    const store = new MockJournalStore(journalSeedData, {
      user_id: 'user-1', create_id: (entity) => `${entity}-1`,
      now: () => '2026-07-21T12:00:00.000Z',
    });
    const repository = new MockDrawSessionRepository(store);
    const session = await repository.create({
      spreadId: null,
      cards: [],
      configuration: {
        cardCount: 0,
        spreadId: `custom:${snapshot.sourceSpreadId}`,
        spreadPositionIds: [snapshot.positions[0]!.sourcePositionId],
        reversalMode: snapshot.reversalMode,
        reversedProbability: 0.5,
        rightProbabilityWhenReversed: 0.5,
        customSpreadId: snapshot.sourceSpreadId,
        customSpreadSnapshot: snapshot,
      },
    });

    expect(session.spreadId).toBeNull();
    expect(session.configuration.customSpreadSnapshot).toEqual(snapshot);
  });
});
