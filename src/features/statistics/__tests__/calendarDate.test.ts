import { describe, expect, it } from 'vitest';

import {
  calendarMonthGrid,
  calendarMonthTitle,
  formatLocalCalendarDate,
  parseLocalCalendarDate,
  shiftCalendarMonth,
} from '../calendarDate';

describe('Insights calendar dates', () => {
  it('formats and parses local calendar dates without UTC shifting', () => {
    expect(formatLocalCalendarDate(new Date(2026, 6, 19, 23, 30))).toBe('2026-07-19');
    expect(parseLocalCalendarDate('2026-07-19')).toEqual(new Date(2026, 6, 19, 12));
  });

  it('rejects impossible or malformed dates', () => {
    expect(parseLocalCalendarDate('2026-02-30')).toBeNull();
    expect(parseLocalCalendarDate('07/19/2026')).toBeNull();
  });

  it('builds complete month rows with Sunday as the first column', () => {
    const july = calendarMonthGrid(new Date(2026, 6, 1));
    expect(july.length % 7).toBe(0);
    expect(july.filter(Boolean)).toHaveLength(31);
    expect(july[3]).toEqual({ date: '2026-07-01', day: 1 });
  });

  it('moves between calendar months and formats the heading', () => {
    const january = shiftCalendarMonth(new Date(2026, 0, 15), -1);
    expect(calendarMonthTitle(january)).toBe('2025 年 12 月');
  });
});
