import type { AppLanguage } from '../../i18n/languagePreference';

export type CalendarDay = {
  date: string;
  day: number;
};

export function formatLocalCalendarDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalCalendarDate(value: string | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year!, month! - 1, day!, 12);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month! - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function startOfCalendarMonth(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), 1, 12);
}

export function shiftCalendarMonth(value: Date, offset: number): Date {
  return new Date(value.getFullYear(), value.getMonth() + offset, 1, 12);
}

export function calendarMonthTitle(
  value: Date,
  language: AppLanguage = 'zh-CN',
): string {
  if (language === 'zh-CN') {
    return `${value.getFullYear()} 年 ${value.getMonth() + 1} 月`;
  }
  return new Intl.DateTimeFormat(language, {
    year: 'numeric',
    month: 'long',
  }).format(value);
}

export function calendarMonthGrid(value: Date): (CalendarDay | null)[] {
  const year = value.getFullYear();
  const month = value.getMonth();
  const leadingBlanks = new Date(year, month, 1, 12).getDay();
  const dayCount = new Date(year, month + 1, 0, 12).getDate();
  const days: (CalendarDay | null)[] = Array.from({ length: leadingBlanks }, () => null);

  for (let day = 1; day <= dayCount; day += 1) {
    days.push({
      date: formatLocalCalendarDate(new Date(year, month, day, 12)),
      day,
    });
  }
  while (days.length % 7 !== 0) days.push(null);
  return days;
}
