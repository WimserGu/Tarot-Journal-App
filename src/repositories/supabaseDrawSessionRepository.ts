import type { SupabaseClient } from '@supabase/supabase-js';

import type { Reading, UUID } from '../domain/types';
import type { DrawSession } from '../features/draw/drawTypes';
import {
  DrawSessionNotFoundError,
  type CreateDrawSessionInput,
  type DrawSessionRepository,
  type UpdateDrawSessionInput,
} from '../features/draw/drawSessionRepository';
import {
  ConflictRepositoryError,
  ForbiddenRepositoryError,
  NetworkRepositoryError,
  UnauthorizedRepositoryError,
  UnknownRepositoryError,
  ValidationRepositoryError,
} from './repositoryErrors';
import { mapDrawSessionCardRow, mapDrawSessionRow, mapReadingRow } from './supabaseMappers';
import { encodeStoredReversalVariant } from './reversalStorage';
import { customSpreadSnapshotRow } from './supabaseCustomSpreadRepository';

type DbError = { code?: string; message?: string } | null;

type AtomicDrawSessionResult = {
  session: DrawSession;
  version: number;
};

function check(error: DbError, operation: string): void {
  if (!error) return;
  if (error.code === '42501') throw new ForbiddenRepositoryError(operation);
  if (error.code === '40001')
    throw new ConflictRepositoryError('The draw session changed on another writer.', operation);
  if (error.code === '23505')
    throw new ConflictRepositoryError('Only one active draw draft is allowed.', operation);
  if (error.code === 'P0002')
    throw new ValidationRepositoryError('The referenced resource was not found.', operation);
  if (error.code === '22023' || error.code === '22P02' || error.code === '23514')
    throw new ValidationRepositoryError('The draw session is invalid.', operation);
  if (/fetch|network|timeout/i.test(error.message ?? ''))
    throw new NetworkRepositoryError(operation);
  throw new UnknownRepositoryError(operation);
}

function integer(value: unknown, field: string): number {
  if (!Number.isSafeInteger(value) || Number(value) < 0) {
    throw new ValidationRepositoryError(`Invalid ${field}.`, 'mapDrawSessionRpc');
  }
  return Number(value);
}

function atomicDrawSessionResult(value: unknown): AtomicDrawSessionResult {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ValidationRepositoryError('Invalid DrawSession RPC response.', 'mapDrawSessionRpc');
  }
  const result = value as Record<string, unknown>;
  if (!result.session || typeof result.session !== 'object' || !Array.isArray(result.cards)) {
    throw new ValidationRepositoryError('Invalid DrawSession RPC response.', 'mapDrawSessionRpc');
  }
  const row = result.session as Record<string, unknown>;
  const session = mapDrawSessionRow(row);
  return {
    session: {
      ...session,
      cards: result.cards.map((card) => mapDrawSessionCardRow(card as Record<string, unknown>)),
    },
    version: integer(row.version, 'draw session version'),
  };
}

function drawSessionCardPayload(cards: CreateDrawSessionInput['cards']) {
  return cards.map((card, index) => ({
    tarot_card_id: card.tarotCardId,
    position_index: card.positionIndex,
    spread_position_id: card.spreadPositionId,
    position_snapshot: card.positionSnapshot ?? `Card ${index + 1}`,
    orientation: card.orientation,
    reversal_expression: encodeStoredReversalVariant(card.reversalVariant),
    source: card.source,
  }));
}

export function drawConfigurationRow(session: Pick<DrawSession, 'configuration'>) {
  const value = session.configuration;
  return {
    card_count: value.cardCount,
    spread_id: value.spreadId,
    spread_position_ids: [...value.spreadPositionIds],
    reversal_mode: value.reversalMode,
    reversed_probability: value.reversedProbability,
    right_probability_when_reversed: value.rightProbabilityWhenReversed,
    question_text: value.questionText,
    source_topic_id: value.sourceTopicId,
    source_question_template_id: value.sourceQuestionTemplateId,
    custom_spread_id: value.customSpreadId,
    custom_spread_snapshot: value.customSpreadSnapshot
      ? customSpreadSnapshotRow(value.customSpreadSnapshot)
      : null,
    hidden_deck_card_ids: value.hiddenDeckCardIds ?? [],
    table: value.table
      ? {
          placements_by_card_id: Object.fromEntries(
            Object.entries(value.table.placementsByCardId).map(([cardId, placement]) => [
              cardId,
              { x: placement.x, y: placement.y, z_index: placement.zIndex },
            ]),
          ),
        }
      : null,
    ritual: value.ritual
      ? {
          stage: value.ritual.stage,
          drawn_count: value.ritual.drawnCount,
          revealed_position_indexes: [...value.ritual.revealedPositionIndexes],
          is_observing: value.ritual.isObserving ?? false,
          card_notes: value.ritual.cardNotes ?? {},
        }
      : null,
  };
}

export class SupabaseDrawSessionRepository implements DrawSessionRepository {
  private readonly listeners = new Set<() => void>();
  constructor(private readonly client: SupabaseClient) {}
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }
  private async userId(): Promise<UUID> {
    const { data, error } = await this.client.auth.getUser();
    if (error || !data.user) throw new UnauthorizedRepositoryError('auth.getUser');
    return data.user.id;
  }
  private async cards(id: UUID) {
    const { data, error } = await this.client
      .from('draw_session_cards')
      .select('*')
      .eq('draw_session_id', id)
      .order('position_index');
    check(error, 'getDrawSession.cards');
    return (data ?? []).map((row) => mapDrawSessionCardRow(row as Record<string, unknown>));
  }
  private async getWithVersion(id: UUID): Promise<AtomicDrawSessionResult | null> {
    await this.userId();
    const { data, error } = await this.client
      .from('draw_sessions')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    check(error, 'getDrawSession');
    if (!data) return null;
    const row = data as Record<string, unknown>;
    return {
      session: { ...mapDrawSessionRow(row), cards: await this.cards(id) },
      version: integer(row.version, 'draw session version'),
    };
  }
  async create(input: CreateDrawSessionInput): Promise<DrawSession> {
    await this.userId();
    const { data, error } = await this.client.rpc('persist_draw_session_draft', {
      p_draw_session_id: null,
      p_expected_version: null,
      p_spread_id: input.spreadId,
      p_configuration: drawConfigurationRow(input),
      p_cards: drawSessionCardPayload(input.cards),
    });
    check(error, 'createDrawSession');
    const result = atomicDrawSessionResult(data);
    this.notify();
    return result.session;
  }
  async update(id: UUID, input: UpdateDrawSessionInput): Promise<DrawSession> {
    const current = await this.getWithVersion(id);
    if (!current) throw new DrawSessionNotFoundError();
    if (current.session.status === 'discarded')
      throw new ValidationRepositoryError(
        'Discarded draw sessions cannot be reopened.',
        'updateDrawSession',
      );
    if (current.session.status === 'saved') {
      throw new ValidationRepositoryError(
        'Saved draw sessions are immutable.',
        'updateDrawSession',
      );
    }
    const status = input.status ?? current.session.status;
    if (input.cards.length === 0 && status === 'saved')
      throw new ValidationRepositoryError(
        'A saved draw session needs at least one card.',
        'updateDrawSession',
      );
    const linkedReadingId = input.linkedReadingId ?? current.session.linkedReadingId;
    if (status === 'saved' && !linkedReadingId)
      throw new ValidationRepositoryError(
        'A saved draw session requires its Reading link.',
        'updateDrawSession',
      );
    const rpc = status === 'saved' ? 'finalize_draw_session' : 'persist_draw_session_draft';
    const parameters = {
      p_draw_session_id: id,
      p_expected_version: current.version,
      p_spread_id: input.spreadId,
      p_configuration: drawConfigurationRow(input),
      p_cards: drawSessionCardPayload(input.cards),
      ...(status === 'saved' ? { p_linked_reading_id: linkedReadingId } : {}),
    };
    const { data, error } = await this.client.rpc(rpc, parameters);
    check(error, 'updateDrawSession');
    const result = atomicDrawSessionResult(data);
    this.notify();
    return result.session;
  }
  async get(id: UUID): Promise<DrawSession | null> {
    return (await this.getWithVersion(id))?.session ?? null;
  }
  async list(): Promise<DrawSession[]> {
    await this.userId();
    const { data, error } = await this.client
      .from('draw_sessions')
      .select('*')
      .neq('status', 'discarded')
      .order('created_at', { ascending: false });
    check(error, 'listDrawSessions');
    return Promise.all(
      (data ?? []).map(async (row) => {
        const session = mapDrawSessionRow(row as Record<string, unknown>);
        return { ...session, cards: await this.cards(session.id) };
      }),
    );
  }
  async getActiveDraft(): Promise<DrawSession | null> {
    await this.userId();
    const { data, error } = await this.client
      .from('draw_sessions')
      .select('*')
      .eq('status', 'draft')
      .maybeSingle();
    check(error, 'getActiveDrawDraft');
    if (!data) return null;
    const session = mapDrawSessionRow(data as Record<string, unknown>);
    return { ...session, cards: await this.cards(session.id) };
  }
  async listRelatedReadings(id: UUID): Promise<Reading[]> {
    await this.userId();
    const { data: cards, error: cardsError } = await this.client
      .from('reading_cards')
      .select('reading_id')
      .eq('draw_session_id', id)
      .eq('source', 'drawn');
    check(cardsError, 'listRelatedReadings.cards');
    const ids = [...new Set((cards ?? []).map((card) => String(card.reading_id)))];
    if (ids.length === 0) return [];
    const { data, error } = await this.client
      .from('readings')
      .select('*')
      .in('id', ids)
      .order('reading_at', { ascending: false });
    check(error, 'listRelatedReadings');
    return (data ?? []).map((row) => mapReadingRow(row as Record<string, unknown>));
  }
  async delete(id: UUID): Promise<void> {
    await this.userId();
    const { error } = await this.client.from('draw_sessions').delete().eq('id', id);
    check(error, 'deleteDrawSession');
    this.notify();
  }
}
