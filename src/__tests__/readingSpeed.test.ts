import { describe, expect, it } from '@rstest/core';

import {
  computeReadingSpeedPerHour,
  computeReadingSpeedSummary,
  isReadingSession,
} from '../features/stats/logic/readingSpeed';
import type { ImmersionLog } from '../shared/types/immersion';

function makeReadingLog(
  id: string,
  durationMinutes: number,
  readingAmount: number,
  readingUnit: 'chars' | 'words' | 'pages',
  dateKey: string,
  language: 'ja' | 'en' = 'ja',
): ImmersionLog {
  return {
    id,
    language,
    category: 'reading_intensive',
    media: 'manga',
    durationMinutes,
    readingAmount,
    readingUnit,
    dateKey,
    createdAt: `${dateKey}T12:00:00.000Z`,
    source: 'live_timer',
    verifiedLiveMinutes: durationMinutes,
  };
}

describe('readingSpeed (KTL-049)', () => {
  it('detects reading categories and media accurately', () => {
    expect(isReadingSession('reading_intensive', 'other')).toBe(true);
    expect(isReadingSession('listening_active', 'manga')).toBe(true);
    expect(isReadingSession('listening_active', 'light_novel')).toBe(true);
    expect(isReadingSession('listening_active', 'anime')).toBe(false);
  });

  it('computes speed per hour safely', () => {
    expect(computeReadingSpeedPerHour(30, 60)).toBe(30);
    expect(computeReadingSpeedPerHour(3000, 30)).toBe(6000);
    expect(computeReadingSpeedPerHour(0, 30)).toBe(0);
    expect(computeReadingSpeedPerHour(10, 0)).toBe(0);
  });

  it('summarizes sessions filtered by language and unit with trend delta', () => {
    const logs = [
      makeReadingLog('r1', 60, 20, 'pages', '2026-12-01', 'ja'),
      makeReadingLog('r2', 60, 40, 'pages', '2026-12-02', 'ja'),
      makeReadingLog('r3', 30, 5000, 'chars', '2026-12-03', 'ja'),
      makeReadingLog('r4', 60, 50, 'pages', '2026-12-04', 'en'),
    ];
    const jaPages = computeReadingSpeedSummary(logs, 'ja', 'pages');
    expect(jaPages.sessionCount).toBe(2);
    expect(jaPages.totalAmount).toBe(60);
    expect(jaPages.averageSpeedPerHour).toBe(30);
    expect(jaPages.bestSpeedPerHour).toBe(40);
    expect(jaPages.trendDeltaPercent).toBe(100);
  });
});
