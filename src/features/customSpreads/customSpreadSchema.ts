import { z } from 'zod';

export const CUSTOM_SPREAD_LIMIT = 10;
export const CUSTOM_SPREAD_CARD_LIMIT = 10;

const optionalText = (maximum: number) =>
  z
    .string()
    .trim()
    .max(maximum)
    .nullable()
    .transform((value) => (value && value.length > 0 ? value : null));

export const customSpreadPositionInputSchema = z.object({
  id: z.string().min(1).optional(),
  positionIndex: z.number().int().min(1).max(CUSTOM_SPREAD_CARD_LIMIT),
  title: z.string().trim().min(1, '请填写牌位名称。').max(30),
  description: optionalText(150),
  normalizedX: z.number().min(0).max(1),
  normalizedY: z.number().min(0).max(1),
  orientation: z.enum(['portrait', 'landscape']),
  zIndex: z.number().int().min(1).max(1000),
});

export const customSpreadSnapshotSchema = z.object({
  sourceSpreadId: z.string().min(1).nullable(),
  name: z.string().trim().min(1).max(30),
  description: optionalText(200),
  cardCount: z.number().int().min(1).max(CUSTOM_SPREAD_CARD_LIMIT),
  reversalMode: z.enum(['disabled', 'standard', 'dual']),
  deckMode: z.enum(['full', 'major', 'minor']),
  positions: z.array(
    customSpreadPositionInputSchema.omit({ id: true }).extend({ sourcePositionId: z.string().min(1) }),
  ),
}).superRefine((value, context) => {
  if (value.positions.length !== value.cardCount) {
    context.addIssue({ code: 'custom', message: '快照牌位数量必须与牌数一致。', path: ['positions'] });
  }
  const indexes = new Set(value.positions.map((position) => position.positionIndex));
  if (indexes.size !== value.cardCount) {
    context.addIssue({ code: 'custom', message: '快照牌位编号无效。', path: ['positions'] });
  }
});

export const saveCustomSpreadInputSchema = z
  .object({
    id: z.string().min(1).optional(),
    expectedUpdatedAt: z.string().datetime({ offset: true }).optional(),
    name: z.string().trim().min(1, '请填写牌阵名称。').max(30),
    description: optionalText(200),
    cardCount: z.number().int().min(1).max(CUSTOM_SPREAD_CARD_LIMIT),
    reversalMode: z.enum(['disabled', 'standard', 'dual']),
    deckMode: z.enum(['full', 'major', 'minor']),
    positions: z.array(customSpreadPositionInputSchema),
  })
  .superRefine((value, context) => {
    if (value.positions.length !== value.cardCount) {
      context.addIssue({ code: 'custom', message: '牌位数量必须与牌数一致。', path: ['positions'] });
      return;
    }
    const indexes = new Set(value.positions.map((position) => position.positionIndex));
    if (indexes.size !== value.positions.length) {
      context.addIssue({ code: 'custom', message: '牌位编号不能重复。', path: ['positions'] });
    }
    for (let index = 1; index <= value.cardCount; index += 1) {
      if (!indexes.has(index)) {
        context.addIssue({ code: 'custom', message: '牌位编号必须从 1 连续排列。', path: ['positions'] });
        break;
      }
    }
    const coordinates = new Set(
      value.positions.map((position) => `${position.normalizedX}:${position.normalizedY}`),
    );
    if (coordinates.size !== value.positions.length) {
      context.addIssue({ code: 'custom', message: '两个牌位不能完全重合。', path: ['positions'] });
    }
  });

export type ValidatedCustomSpreadInput = z.output<typeof saveCustomSpreadInputSchema>;
