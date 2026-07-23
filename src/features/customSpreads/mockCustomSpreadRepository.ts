import type { UUID } from '../../domain/types';
import { JournalStore, mockJournalStore } from '../../repositories/mockJournalStore';
import { ConflictRepositoryError, ValidationRepositoryError } from '../../repositories/repositoryErrors';
import {
  CustomSpreadLimitError,
  CustomSpreadNotFoundError,
  type CustomSpreadRepository,
} from './customSpreadRepository';
import { CUSTOM_SPREAD_LIMIT, saveCustomSpreadInputSchema } from './customSpreadSchema';
import type { CustomSpread, CustomSpreadPosition } from './customSpreadTypes';

function clone(spread: CustomSpread): CustomSpread {
  return { ...spread, positions: spread.positions.map((position) => ({ ...position })) };
}

export class MockCustomSpreadRepository implements CustomSpreadRepository {
  constructor(private readonly store: JournalStore) {}

  subscribe(listener: () => void): () => void {
    return this.store.subscribe(listener);
  }

  async list(): Promise<CustomSpread[]> {
    await this.store.ready();
    const data = this.store.snapshot();
    return (data.custom_spreads ?? [])
      .filter((spread) => spread.userId === this.store.userId)
      .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
      .map((spread) =>
        clone({
          ...spread,
          positions: (data.custom_spread_positions ?? [])
            .filter((position) => position.spreadId === spread.id)
            .sort((first, second) => first.positionIndex - second.positionIndex),
        }),
      );
  }

  async get(id: UUID): Promise<CustomSpread | null> {
    return (await this.list()).find((spread) => spread.id === id) ?? null;
  }

  async save(input: Parameters<CustomSpreadRepository['save']>[0]): Promise<CustomSpread> {
    await this.store.ready();
    const value = saveCustomSpreadInputSchema.parse(input);
    const current = value.id ? await this.get(value.id) : null;
    if (value.id && !current) throw new CustomSpreadNotFoundError();
    if (current && value.expectedUpdatedAt && current.updatedAt !== value.expectedUpdatedAt) {
      throw new ConflictRepositoryError('牌阵已在其他位置更新，请重新加载。', 'saveCustomSpread');
    }
    if (!current && (await this.list()).length >= CUSTOM_SPREAD_LIMIT) {
      throw new CustomSpreadLimitError();
    }

    const now = this.store.now();
    const id = current?.id ?? this.store.createId('custom-spread');
    const spreadRecord = {
      id,
      userId: this.store.userId,
      name: value.name,
      description: value.description,
      cardCount: value.cardCount,
      reversalMode: value.reversalMode,
      deckMode: value.deckMode,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
    };
    const positions: CustomSpreadPosition[] = value.positions
      .sort((first, second) => first.positionIndex - second.positionIndex)
      .map((position) => ({
        ...position,
        id: position.id ?? this.store.createId('custom-spread-position'),
        spreadId: id,
        userId: this.store.userId,
        createdAt:
          current?.positions.find((candidate) => candidate.id === position.id)?.createdAt ?? now,
        updatedAt: now,
      }));

    if (new Set(positions.map((position) => position.id)).size !== positions.length) {
      throw new ValidationRepositoryError('牌位标识不能重复。', 'saveCustomSpread');
    }

    await this.store.mutate((data) => {
      data.custom_spreads = data.custom_spreads.filter((spread) => spread.id !== id);
      data.custom_spreads.push(spreadRecord);
      data.custom_spread_positions = data.custom_spread_positions.filter(
        (position) => position.spreadId !== id,
      );
      data.custom_spread_positions.push(...positions);
    });
    return clone({ ...spreadRecord, positions });
  }

  async delete(id: UUID, expectedUpdatedAt?: string): Promise<void> {
    await this.store.ready();
    const current = await this.get(id);
    if (!current) throw new CustomSpreadNotFoundError();
    if (expectedUpdatedAt && current.updatedAt !== expectedUpdatedAt) {
      throw new ConflictRepositoryError('牌阵已在其他位置更新，请重新加载。', 'deleteCustomSpread');
    }
    await this.store.mutate((data) => {
      data.custom_spreads = data.custom_spreads.filter((spread) => spread.id !== id);
      data.custom_spread_positions = data.custom_spread_positions.filter(
        (position) => position.spreadId !== id,
      );
      data.readings = data.readings.map((reading) =>
        reading.custom_spread_id === id ? { ...reading, custom_spread_id: null } : reading,
      );
    });
  }
}

export const customSpreadRepository = new MockCustomSpreadRepository(mockJournalStore);
