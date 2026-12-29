import { describe, expect, test } from '@rstest/core';

import { getWrappedSummary, shiftDateKey } from '../shared/services/analytics';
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
});
