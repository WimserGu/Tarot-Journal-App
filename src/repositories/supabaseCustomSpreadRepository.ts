import type { SupabaseClient } from '@supabase/supabase-js';

import type { CustomSpreadSnapshot, UUID } from '../domain/types';
import {
  CustomSpreadBackendUnavailableError,
  CustomSpreadLimitError,
  CustomSpreadNotFoundError,
  type CustomSpreadRepository,
} from '../features/customSpreads/customSpreadRepository';
import {
  customSpreadSnapshotSchema,
  saveCustomSpreadInputSchema,
} from '../features/customSpreads/customSpreadSchema';
import type {
  CustomSpread,
  CustomSpreadPosition,
  SaveCustomSpreadInput,
} from '../features/customSpreads/customSpreadTypes';
import {
  ConflictRepositoryError,
  ForbiddenRepositoryError,
  UnauthorizedRepositoryError,
  UnknownRepositoryError,
  ValidationRepositoryError,
} from './repositoryErrors';

type Row = Record<string, unknown>;
type DbError = { code?: string; message?: string } | null;

function record(value: unknown, field: string): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ValidationRepositoryError(`Invalid ${field}.`, 'map');
  }
  return value as Row;
}

export function customSpreadSnapshotRow(snapshot: CustomSpreadSnapshot): Row {
  return {
    source_spread_id: snapshot.sourceSpreadId,
    name: snapshot.name,
    description: snapshot.description,
    card_count: snapshot.cardCount,
    reversal_mode: snapshot.reversalMode,
    deck_mode: snapshot.deckMode,
    positions: snapshot.positions.map((position) => ({
      source_position_id: position.sourcePositionId,
      position_index: position.positionIndex,
      title: position.title,
      description: position.description,
      normalized_x: position.normalizedX,
      normalized_y: position.normalizedY,
      orientation: position.orientation,
      z_index: position.zIndex,
    })),
  };
}

export function mapCustomSpreadSnapshot(value: unknown): CustomSpreadSnapshot {
  const row = record(value, 'custom_spread_snapshot');
  if (!Array.isArray(row.positions)) {
    throw new ValidationRepositoryError('Invalid custom spread positions.', 'map');
  }
  return customSpreadSnapshotSchema.parse({
    sourceSpreadId: row.source_spread_id,
    name: row.name,
    description: row.description,
    cardCount: row.card_count,
    reversalMode: row.reversal_mode,
    deckMode: row.deck_mode,
    positions: row.positions.map((item) => {
      const position = record(item, 'custom_spread_snapshot.positions');
      return {
        sourcePositionId: position.source_position_id,
        positionIndex: position.position_index,
        title: position.title,
        description: position.description,
        normalizedX: position.normalized_x,
        normalizedY: position.normalized_y,
        orientation: position.orientation,
        zIndex: position.z_index,
      };
    }),
  });
}

function requiredString(row: Row, key: string): string {
  const value = row[key];
  if (typeof value !== 'string') throw new ValidationRepositoryError(`Invalid ${key}.`, 'map');
  return value;
}

function nullableString(row: Row, key: string): string | null {
  return row[key] === null ? null : requiredString(row, key);
}

function number(row: Row, key: string): number {
  const value = row[key];
  if (typeof value !== 'number') throw new ValidationRepositoryError(`Invalid ${key}.`, 'map');
  return value;
}

export function mapCustomSpreadPositionRow(row: Row): CustomSpreadPosition {
  const orientation = requiredString(row, 'orientation');
  if (orientation !== 'portrait' && orientation !== 'landscape') {
    throw new ValidationRepositoryError('Invalid orientation.', 'mapCustomSpreadPosition');
  }
  return {
    id: requiredString(row, 'id'),
    spreadId: requiredString(row, 'spread_id'),
    userId: requiredString(row, 'user_id'),
    positionIndex: number(row, 'position_index'),
    title: requiredString(row, 'title'),
    description: nullableString(row, 'description'),
    normalizedX: number(row, 'normalized_x'),
    normalizedY: number(row, 'normalized_y'),
    orientation,
    zIndex: number(row, 'z_index'),
    createdAt: requiredString(row, 'created_at'),
    updatedAt: requiredString(row, 'updated_at'),
  };
}

function mapCustomSpreadRow(row: Row, positions: CustomSpreadPosition[]): CustomSpread {
  const reversalMode = requiredString(row, 'reversal_mode');
  const deckMode = requiredString(row, 'deck_mode');
  if (!['disabled', 'standard', 'dual'].includes(reversalMode)) {
    throw new ValidationRepositoryError('Invalid reversal mode.', 'mapCustomSpread');
  }
  if (!['full', 'major', 'minor'].includes(deckMode)) {
    throw new ValidationRepositoryError('Invalid deck mode.', 'mapCustomSpread');
  }
  const spread: CustomSpread = {
    id: requiredString(row, 'id'),
    userId: requiredString(row, 'user_id'),
    name: requiredString(row, 'name'),
    description: nullableString(row, 'description'),
    cardCount: number(row, 'card_count'),
    reversalMode: reversalMode as CustomSpread['reversalMode'],
    deckMode: deckMode as CustomSpread['deckMode'],
    positions: positions.sort((first, second) => first.positionIndex - second.positionIndex),
    createdAt: requiredString(row, 'created_at'),
    updatedAt: requiredString(row, 'updated_at'),
  };
  const validation = saveCustomSpreadInputSchema.safeParse({
    id: spread.id,
    expectedUpdatedAt: spread.updatedAt,
    name: spread.name,
    description: spread.description,
    cardCount: spread.cardCount,
    reversalMode: spread.reversalMode,
    deckMode: spread.deckMode,
    positions: spread.positions,
  });
  if (!validation.success) {
    throw new ValidationRepositoryError(
      '牌阵数据不完整，请重新编辑后保存。',
      'mapCustomSpread',
    );
  }
  return spread;
}

function throwMapped(error: DbError, operation: string): never {
  if (error?.code === '42P01' || error?.code === 'PGRST202' || error?.code === 'PGRST205') {
    throw new CustomSpreadBackendUnavailableError();
  }
  if (error?.code === 'P0001' && error.message === 'custom spread limit reached') {
    throw new CustomSpreadLimitError();
  }
  if (error?.code === 'P0002') throw new CustomSpreadNotFoundError();
  if (error?.code === '40001') {
    throw new ConflictRepositoryError('牌阵已在其他位置更新，请重新加载。', operation);
  }
  if (error?.code === '42501') throw new ForbiddenRepositoryError(operation);
  if (error?.code === '22023' || error?.code === '23514' || error?.code === '23505') {
    throw new ValidationRepositoryError('牌阵数据不完整，请重新编辑后保存。', operation);
  }
  throw new UnknownRepositoryError(operation);
}

export class SupabaseCustomSpreadRepository implements CustomSpreadRepository {
  private readonly listeners = new Set<() => void>();

  constructor(private readonly client: SupabaseClient) {}

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }

  private async requireUser(): Promise<void> {
    const { data, error } = await this.client.auth.getUser();
    if (error || !data.user) throw new UnauthorizedRepositoryError('auth.getUser');
  }

  private async positions(spreadId?: UUID): Promise<CustomSpreadPosition[]> {
    let query = this.client.from('custom_spread_positions').select('*');
    if (spreadId) query = query.eq('spread_id', spreadId);
    const { data, error } = await query.order('position_index');
    if (error) throwMapped(error, 'listCustomSpreadPositions');
    return (data ?? []).map((row) => mapCustomSpreadPositionRow(row as Row));
  }

  async list(): Promise<CustomSpread[]> {
    await this.requireUser();
    const [{ data, error }, positions] = await Promise.all([
      this.client.from('custom_spreads').select('*').order('updated_at', { ascending: false }),
      this.positions(),
    ]);
    if (error) throwMapped(error, 'listCustomSpreads');
    return (data ?? []).map((row) => {
      const spreadId = String(row.id);
      return mapCustomSpreadRow(
        row as Row,
        positions.filter((position) => position.spreadId === spreadId),
      );
    });
  }

  async get(id: UUID): Promise<CustomSpread | null> {
    await this.requireUser();
    const { data, error } = await this.client
      .from('custom_spreads')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throwMapped(error, 'getCustomSpread');
    return data ? mapCustomSpreadRow(data as Row, await this.positions(id)) : null;
  }

  async save(input: SaveCustomSpreadInput): Promise<CustomSpread> {
    await this.requireUser();
    const value = saveCustomSpreadInputSchema.parse(input);
    const { data, error } = await this.client.rpc('save_custom_spread', {
      p_spread_id: value.id ?? null,
      p_expected_updated_at: value.expectedUpdatedAt ?? null,
      p_name: value.name,
      p_description: value.description,
      p_card_count: value.cardCount,
      p_reversal_mode: value.reversalMode,
      p_deck_mode: value.deckMode,
      p_positions: value.positions.map((position) => ({
        id: position.id ?? null,
        position_index: position.positionIndex,
        title: position.title,
        description: position.description,
        normalized_x: position.normalizedX,
        normalized_y: position.normalizedY,
        orientation: position.orientation,
        z_index: position.zIndex,
      })),
    });
    if (error) throwMapped(error, 'saveCustomSpread');
    const spread = await this.get(String(data));
    if (!spread) throw new UnknownRepositoryError('saveCustomSpread');
    this.notify();
    return spread;
  }

  async delete(id: UUID, expectedUpdatedAt?: string): Promise<void> {
    await this.requireUser();
    const { error } = await this.client.rpc('delete_custom_spread', {
      p_spread_id: id,
      p_expected_updated_at: expectedUpdatedAt ?? null,
    });
    if (error) throwMapped(error, 'deleteCustomSpread');
    this.notify();
  }
}
