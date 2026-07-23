import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { SupabaseCustomSpreadRepository } from '../supabaseCustomSpreadRepository';
import { CustomSpreadBackendUnavailableError } from '../../features/customSpreads/customSpreadRepository';

// Supabase serializes timestamptz values with an explicit UTC offset.
const now = '2026-07-21T12:00:00.000000+00:00';
const spreadRow = {
  id: '10000000-0000-4000-8000-000000000001', user_id: 'user-1', name: '关系发展',
  description: null, card_count: 1, reversal_mode: 'dual', deck_mode: 'full',
  created_at: now, updated_at: now,
};
const positionRow = {
  id: '20000000-0000-4000-8000-000000000001', spread_id: spreadRow.id, user_id: 'user-1',
  position_index: 1, title: '当前状态', description: null, normalized_x: 0.5,
  normalized_y: 0.5, orientation: 'portrait', z_index: 1, created_at: now, updated_at: now,
};

function fakeClient() {
  const rpc = vi.fn(async () => ({ data: spreadRow.id, error: null }));
  const from = vi.fn((table: string) => {
    const query = {
      select: vi.fn(() => query), eq: vi.fn(() => query),
      maybeSingle: vi.fn(async () => ({ data: spreadRow, error: null })),
      order: vi.fn(async () => ({
        data: table === 'custom_spread_positions' ? [positionRow] : [spreadRow], error: null,
      })),
    };
    return query;
  });
  return {
    rpc,
    client: {
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'user-1' } }, error: null })) },
      rpc, from,
    } as unknown as SupabaseClient,
  };
}

describe('SupabaseCustomSpreadRepository', () => {
  it('saves all positions through one atomic RPC and reloads the result', async () => {
    const fake = fakeClient();
    const repository = new SupabaseCustomSpreadRepository(fake.client);
    const spread = await repository.save({
      name: '关系发展', description: null, cardCount: 1, reversalMode: 'dual', deckMode: 'full',
      positions: [{ positionIndex: 1, title: '当前状态', description: null,
        normalizedX: 0.5, normalizedY: 0.5, orientation: 'portrait', zIndex: 1 }],
    });

    expect(spread.positions[0]).toMatchObject({ title: '当前状态', normalizedX: 0.5 });
    expect(fake.rpc).toHaveBeenCalledWith('save_custom_spread', expect.objectContaining({
      p_spread_id: null,
      p_positions: [expect.objectContaining({ position_index: 1, normalized_x: 0.5 })],
    }));
  });

  it.each(['42P01', 'PGRST202', 'PGRST205'])('maps missing remote schema code %s to an unavailable state', async (code) => {
    const query = {
      select: vi.fn(() => query),
      order: vi.fn(async () => ({ data: null, error: { code, message: 'missing schema' } })),
    };
    const client = {
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'user-1' } }, error: null })) },
      from: vi.fn(() => query),
    } as unknown as SupabaseClient;

    await expect(new SupabaseCustomSpreadRepository(client).list()).rejects.toBeInstanceOf(
      CustomSpreadBackendUnavailableError,
    );
  });
});
