import type { QuestionDrawMode } from '@/domain/types';

export const QUESTION_DRAW_MODE_OPTIONS: readonly {
  label: string;
  value: QuestionDrawMode;
}[] = [
  { label: '自由牌阵', value: 'free-table' },
  { label: '单张牌阵', value: 'single-card' },
  { label: '三张牌阵', value: 'three-cards' },
];

export function questionDrawModeLabel(mode: QuestionDrawMode): string {
  return QUESTION_DRAW_MODE_OPTIONS.find((option) => option.value === mode)?.label ?? '单张牌阵';
}

export function questionDrawRoute(
  mode: QuestionDrawMode,
): '/draw/table' | '/draw/single' | '/draw/three-card' {
  if (mode === 'free-table') return '/draw/table';
  if (mode === 'three-cards') return '/draw/three-card';
  return '/draw/single';
}
