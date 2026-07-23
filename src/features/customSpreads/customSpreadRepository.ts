import type { UUID } from '../../domain/types';
import type { CustomSpread, SaveCustomSpreadInput } from './customSpreadTypes';

export interface CustomSpreadRepository {
  subscribe(listener: () => void): () => void;
  list(): Promise<CustomSpread[]>;
  get(id: UUID): Promise<CustomSpread | null>;
  save(input: SaveCustomSpreadInput): Promise<CustomSpread>;
  delete(id: UUID, expectedUpdatedAt?: string): Promise<void>;
}

export class CustomSpreadNotFoundError extends Error {
  constructor() {
    super('未找到这个自定义牌阵。');
    this.name = 'CustomSpreadNotFoundError';
  }
}

export class CustomSpreadLimitError extends Error {
  constructor() {
    super('你已经创建了 10 个自定义牌阵。');
    this.name = 'CustomSpreadLimitError';
  }
}

export class CustomSpreadBackendUnavailableError extends Error {
  constructor() {
    super('自定义牌阵服务尚未完成数据库更新。');
    this.name = 'CustomSpreadBackendUnavailableError';
  }
}
