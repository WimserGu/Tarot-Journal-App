import type { QuestionDrawMode } from '@/domain/types';
import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

export const QUESTION_DRAW_MODE_OPTIONS: readonly {
  label: string;
  value: QuestionDrawMode;
}[] = [
  { label: '自由牌阵', value: 'free-table' },
  { label: '单张牌阵', value: 'single-card' },
  { label: '三张牌阵', value: 'three-cards' },
];

export function questionDrawModeLabel(
  mode: QuestionDrawMode,
  language: AppLanguage = 'zh-CN',
): string {
  const key =
    mode === 'free-table' ? 'free' : mode === 'three-cards' ? 'three' : 'single';
  return (language === 'en' ? en.draw.modeNames : zhCN.draw.modeNames)[key];
}

export function questionDrawRoute(
  mode: QuestionDrawMode,
): '/draw/table' | '/draw/single' | '/draw/three-card' {
  if (mode === 'free-table') return '/draw/table';
  if (mode === 'three-cards') return '/draw/three-card';
  return '/draw/single';
}
