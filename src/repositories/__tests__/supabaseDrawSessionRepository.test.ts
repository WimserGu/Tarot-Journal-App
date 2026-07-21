import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_DRAW_CONFIGURATION } from '../../features/draw/drawTypes';
import {
  ConflictRepositoryError,
  NetworkRepositoryError,
  ValidationRepositoryError,
} from '../repositoryErrors';
import { SupabaseDrawSessionRepository } from '../supabaseDrawSessionRepository';

const now = '2026-07-16T12:00:00.000Z';
const sessionRow = {
  id: '40000000-0000-4000-8000-000000000001',
  user_id: 'user-1',
  created_at: now,
  updated_at: now,
  spread_id: 'single-card',
  configuration: {
    card_count: 1,
    spread_id: 'single-card',
    spread_position_ids: ['single-card.reflection'],
    reversal_mode: 'standard',
    reversed_probability: 0.5,
    right_probability_when_reversed: 0.5,
  },
  status: 'draft',
  linked_reading_id: null,
  version: 3,
};
const cardRow = {
  id: '40000000-0000-4000-8000-000000000002',
  user_id: 'user-1',
  draw_session_id: sessionRow.id,
  tarot_card_id: 0,
  position_index: 0,
  spread_position_id: 'single-card.reflection',
  position_snapshot: 'Reflection',
  orientation: 'upright',
  reversal_expression: null,
  source: 'drawn',
  created_at: now,
  updated_at: now,
};

const input = () => ({
  spreadId: 'single-card',
  configuration: DEFAULT_DRAW_CONFIGURATION,
  cards: [
    {
      id: 'drawn-1',
      tarotCardId: 0,
      positionIndex: 0,
      spreadPositionId: 'single-card.reflection',
      positionSnapshot: 'Reflection',
      orientation: 'upright' as const,
      reversalVariant: null,
      source: 'drawn' as const,
      drawSessionId: sessionRow.id,
    },
  ],
});

function fakeClient(
  options: {
    rpcData?: unknown;
    rpcError?: { code?: string; message?: string };
    parent?: Record<string, unknown> | null;
    cards?: Record<string, unknown>[];
  } = {},
) {
  const rpc = vi.fn(async (_name: string, _parameters: Record<string, unknown>) => ({
    data:
      options.rpcData === undefined ? { session: sessionRow, cards: [cardRow] } : options.rpcData,
    error: options.rpcError ?? null,
  }));
  const from = vi.fn((table: string) => {
    const query = {
      select: vi.fn(() => query),
      eq: vi.fn(() => query),
      maybeSingle: vi.fn(async () => ({
        data: options.parent === undefined ? sessionRow : options.parent,
        error: null,
      })),
      order: vi.fn(async () => ({ data: options.cards ?? [cardRow], error: null })),
    };
    if (table !== 'draw_sessions' && table !== 'draw_session_cards') {
      throw new Error(`Unexpected table ${table}`);
    }
    return query;
  });
  return {
    client: {
      auth: {
        getUser: vi.fn(async () => ({ data: { user: { id: 'user-1' } }, error: null })),
      },
      rpc,
      from,
    } as unknown as SupabaseClient,
    rpc,
    from,
  };
}

describe('SupabaseDrawSessionRepository atomic adapter', () => {
  it('creates through persist_draw_session_draft without client ownership fields', async () => {
    const fake = fakeClient();
    const repository = new SupabaseDrawSessionRepository(fake.client);

    const created = await repository.create(input());

    expect(created.id).toBe(sessionRow.id);
    expect(created.cards[0]).toMatchObject({
      id: cardRow.id,
      drawSessionId: sessionRow.id,
    });
    expect(fake.rpc).toHaveBeenCalledWith('persist_draw_session_draft', {
      p_draw_session_id: null,
      p_expected_version: null,
      p_spread_id: 'single-card',
      p_configuration: expect.any(Object),
      p_cards: [
        expect.objectContaining({
          tarot_card_id: 0,
          position_index: 0,
          reversal_expression: null,
        }),
      ],
    });
    const rpcParameters = fake.rpc.mock.calls[0]?.[1] as unknown as {
      p_cards: Record<string, unknown>[];
    };
    expect(rpcParameters).not.toHaveProperty('user_id');
    expect(rpcParameters.p_cards[0]).not.toHaveProperty('user_id');
    expect(fake.from).not.toHaveBeenCalled();
  });

  it('replaces a draft through one RPC using the internal expected version', async () => {
    const fake = fakeClient();
    const repository = new SupabaseDrawSessionRepository(fake.client);

    await repository.update(sessionRow.id, input());

    expect(fake.rpc).toHaveBeenCalledOnce();
    expect(fake.rpc).toHaveBeenCalledWith(
      'persist_draw_session_draft',
      expect.objectContaining({
        p_draw_session_id: sessionRow.id,
        p_expected_version: 3,
      }),
    );
    expect(fake.from).toHaveBeenCalledWith('draw_sessions');
    expect(fake.from).toHaveBeenCalledWith('draw_session_cards');
  });

  it('finalizes through one RPC and never mutates parent or child tables directly', async () => {
    const fake = fakeClient({
      rpcData: {
        session: { ...sessionRow, status: 'saved', linked_reading_id: 'reading-1', version: 4 },
        cards: [cardRow],
      },
    });
    const repository = new SupabaseDrawSessionRepository(fake.client);

    const saved = await repository.update(sessionRow.id, {
      ...input(),
      status: 'saved',
      linkedReadingId: 'reading-1',
    });

    expect(saved.status).toBe('saved');
    expect(fake.rpc).toHaveBeenCalledWith(
      'finalize_draw_session',
      expect.objectContaining({
        p_draw_session_id: sessionRow.id,
        p_expected_version: 3,
        p_linked_reading_id: 'reading-1',
      }),
    );
    expect(fake.from).toHaveBeenCalledTimes(2);
  });

  it.each([
    [{ code: '40001', message: 'version conflict' }, ConflictRepositoryError],
    [{ message: 'Failed to fetch' }, NetworkRepositoryError],
  ])('maps injected atomic RPC failures without notifying', async (rpcError, Expected) => {
    const fake = fakeClient({ rpcError });
    const repository = new SupabaseDrawSessionRepository(fake.client);
    const listener = vi.fn();
    repository.subscribe(listener);

    await expect(repository.create(input())).rejects.toBeInstanceOf(Expected);
    expect(listener).not.toHaveBeenCalled();
    expect(fake.from).not.toHaveBeenCalled();
  });

  it('rejects malformed RPC snapshots and does not notify listeners', async () => {
    const fake = fakeClient({ rpcData: { session: sessionRow, cards: 'invalid' } });
    const repository = new SupabaseDrawSessionRepository(fake.client);
    const listener = vi.fn();
    repository.subscribe(listener);

    await expect(repository.create(input())).rejects.toBeInstanceOf(ValidationRepositoryError);
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps finalize failure atomic at the adapter boundary', async () => {
    const fake = fakeClient({ rpcError: { code: '40001', message: 'injected failure' } });
    const repository = new SupabaseDrawSessionRepository(fake.client);
    const listener = vi.fn();
    repository.subscribe(listener);

    await expect(
      repository.update(sessionRow.id, {
        ...input(),
        status: 'saved',
        linkedReadingId: 'reading-1',
      }),
    ).rejects.toBeInstanceOf(ConflictRepositoryError);

    expect(fake.rpc).toHaveBeenCalledOnce();
    expect(fake.rpc).toHaveBeenCalledWith('finalize_draw_session', expect.any(Object));
    expect(fake.from).toHaveBeenCalledTimes(2);
    expect(listener).not.toHaveBeenCalled();
  });
});
