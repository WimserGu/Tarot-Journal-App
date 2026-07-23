import type {
  CustomSpreadDeckMode,
  CustomSpreadPositionOrientation,
  CustomSpreadSnapshot,
  ISODateTime,
  ReversalMode,
  UUID,
} from '../../domain/types';

export type CustomSpreadPosition = {
  id: UUID;
  spreadId: UUID;
  userId: UUID;
  positionIndex: number;
  title: string;
  description: string | null;
  normalizedX: number;
  normalizedY: number;
  orientation: CustomSpreadPositionOrientation;
  zIndex: number;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
};

export type CustomSpread = {
  id: UUID;
  userId: UUID;
  name: string;
  description: string | null;
  cardCount: number;
  reversalMode: ReversalMode;
  deckMode: CustomSpreadDeckMode;
  positions: CustomSpreadPosition[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
};

export type CustomSpreadRecord = Omit<CustomSpread, 'positions'>;

export type CustomSpreadPositionInput = Pick<
  CustomSpreadPosition,
  | 'positionIndex'
  | 'title'
  | 'description'
  | 'normalizedX'
  | 'normalizedY'
  | 'orientation'
  | 'zIndex'
> & {
  id?: UUID;
};

export type SaveCustomSpreadInput = Pick<
  CustomSpread,
  'name' | 'description' | 'cardCount' | 'reversalMode' | 'deckMode'
> & {
  id?: UUID;
  expectedUpdatedAt?: ISODateTime;
  positions: CustomSpreadPositionInput[];
};

export function customSpreadSnapshot(spread: CustomSpread): CustomSpreadSnapshot {
  return {
    sourceSpreadId: spread.id,
    name: spread.name,
    description: spread.description,
    cardCount: spread.cardCount,
    reversalMode: spread.reversalMode,
    deckMode: spread.deckMode,
    positions: [...spread.positions]
      .sort((first, second) => first.positionIndex - second.positionIndex)
      .map((position) => ({
        sourcePositionId: position.id,
        positionIndex: position.positionIndex,
        title: position.title,
        description: position.description,
        normalizedX: position.normalizedX,
        normalizedY: position.normalizedY,
        orientation: position.orientation,
        zIndex: position.zIndex,
      })),
  };
}
