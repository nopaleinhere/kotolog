import { describe, expect, test } from '@rstest/core';

import {
  formatLongDuration,
  getAvailableWrappedRecaps,
  getWrappedSummary,
  isMonthlyWrappedWindow,
  isWeeklyWrappedWindow,
  shiftDateKey,
} from '../shared/services/analytics';
import { setActiveLocale } from '../shared/locales';
import type { ImmersionLog } from '../shared/types/immersion';

function makeLog(overrides: Partial<ImmersionLog> = {}): ImmersionLog {
  return {
    id: 'w-1',
    category: 'listening_active',
    media: 'anime',
    durationMinutes: 30,
    createdAt: '2026-12-24T10:00:00.000Z',
    dateKey: '2026-12-24',
    language: 'ja',
    source: 'live_timer',
    verifiedLiveMinutes: 30,
    ...overrides,
  };
}

describe('Weekly & Monthly Wrapped (KTL-022)', () => {
  test('returns safe defaults when no logs exist', () => {
    const wrapped = getWrappedSummary([], '2026-12-24', 60, 'weekly');
    expect(wrapped.periodLabel).toBe('WEEKLY WRAPPED');
    expect(wrapped.totalMinutes).toBe(0);
    expect(wrapped.totalSessions).toBe(0);
    expect(wrapped.activeDays).toBe(0);
    expect(wrapped.avgDailyMinutes).toBe(0);
    expect(wrapped.topLanguageLabel).toBe('-');
    expect(wrapped.topMediaLabel).toBe('-');
  });

  test('filters weekly (7d) vs monthly (30d) windows and identifies top stats', () => {
    const today = '2026-12-24';
    const logs: ImmersionLog[] = [
      makeLog({ id: 'w1', dateKey: today, durationMinutes: 60, language: 'ja', media: 'anime' }),
      makeLog({
        id: 'w2',
        dateKey: shiftDateKey(today, -2),
        durationMinutes: 40,
        language: 'en',
        media: 'podcast',
      }),
      makeLog({
        id: 'm1',
        dateKey: shiftDateKey(today, -15),
        durationMinutes: 120,
        language: 'en',
        media: 'podcast',
      }),
      // Outside 30 days
      makeLog({
        id: 'old',
        dateKey: shiftDateKey(today, -45),
        durationMinutes: 500,
        language: 'ko',
        media: 'novel',
      }),
    ];

    const weekly = getWrappedSummary(logs, today, 60, 'weekly');
    expect(weekly.totalMinutes).toBe(100);
    expect(weekly.totalSessions).toBe(2);
    expect(weekly.activeDays).toBe(2);
    expect(weekly.avgDailyMinutes).toBe(Math.round(100 / 7));
    expect(weekly.topLanguageLabel).toBe('Jepang');
    expect(weekly.topMediaLabel).toBe('Anime');

    const monthly = getWrappedSummary(logs, today, 60, 'monthly');
    expect(monthly.periodLabel).toBe('MONTHLY WRAPPED');
    expect(monthly.totalMinutes).toBe(220);
    expect(monthly.totalSessions).toBe(3);
    expect(monthly.activeDays).toBe(3);
    expect(monthly.topLanguageLabel).toBe('Inggris');
    expect(monthly.topMediaLabel).toBe('Podcast');
  });

  test('detects weekly and monthly wrapped date windows accurately', () => {
    // 2026-12-27 is Sunday, 2026-12-28 is Monday, 2026-12-29 is Tuesday
    expect(isWeeklyWrappedWindow('2026-12-27')).toBe(true);
    expect(isWeeklyWrappedWindow('2026-12-28')).toBe(true);
    expect(isWeeklyWrappedWindow('2026-12-29')).toBe(false);
    expect(isWeeklyWrappedWindow('2026-12-24')).toBe(false);

    // 2026-12-31 is last day of month; 2027-01-01..03 are first 3 days
    expect(isMonthlyWrappedWindow('2026-12-31')).toBe(true);
    expect(isMonthlyWrappedWindow('2027-01-01')).toBe(true);
    expect(isMonthlyWrappedWindow('2027-01-03')).toBe(true);
    expect(isMonthlyWrappedWindow('2027-01-04')).toBe(false);
    expect(isMonthlyWrappedWindow('2026-12-15')).toBe(false);
  });

  test('returns only relevant wrapped recaps that have logged sessions', () => {
    // Mid-week & mid-month (Tuesday 2026-12-15): nothing shown
    const midLog = makeLog({ dateKey: '2026-12-15', durationMinutes: 30 });
    expect(getAvailableWrappedRecaps([midLog], '2026-12-15', 60)).toEqual([]);

    // Sunday 2026-12-20: weekly only
    const sunLog = makeLog({ dateKey: '2026-12-20', durationMinutes: 45 });
    const sunRecaps = getAvailableWrappedRecaps([sunLog], '2026-12-20', 60);
    expect(sunRecaps.map((r) => r.period)).toEqual(['weekly']);

    // Empty logs on Sunday: hidden
    expect(getAvailableWrappedRecaps([], '2026-12-20', 60)).toEqual([]);

    // Friday 2027-01-01: monthly only
    const janLog = makeLog({ dateKey: '2027-01-01', durationMinutes: 40 });
    const janRecaps = getAvailableWrappedRecaps([janLog], '2027-01-01', 60);
    expect(janRecaps.map((r) => r.period)).toEqual(['monthly']);

    // Monday 2026-11-02 (Monday AND day <= 3): both weekly and monthly
    const bothLog = makeLog({ dateKey: '2026-11-02', durationMinutes: 50 });
    const bothRecaps = getAvailableWrappedRecaps([bothLog], '2026-11-02', 60);
    expect(bothRecaps.map((r) => r.period)).toEqual(['weekly', 'monthly']);
  });

  test('formats long full-unit durations clearly across id, en, and ja', () => {
    setActiveLocale('id');
    expect(formatLongDuration(0)).toBe('0 menit');
    expect(formatLongDuration(1)).toBe('1 menit');
    expect(formatLongDuration(45)).toBe('45 menit');
    expect(formatLongDuration(60)).toBe('1 jam');
    expect(formatLongDuration(135)).toBe('2 jam 15 menit');

    setActiveLocale('en');
    expect(formatLongDuration(1)).toBe('1 minute');
    expect(formatLongDuration(45)).toBe('45 minutes');
    expect(formatLongDuration(60)).toBe('1 hour');
    expect(formatLongDuration(135)).toBe('2 hrs 15 mins');

    setActiveLocale('ja');
    expect(formatLongDuration(45)).toBe('45分');
    expect(formatLongDuration(60)).toBe('1時間');
    expect(formatLongDuration(135)).toBe('2時間15分');

    setActiveLocale('id');
  });
});
