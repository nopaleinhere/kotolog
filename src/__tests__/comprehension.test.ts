import { describe, expect, test } from '@rstest/core';

import { getComprehensionPulse } from '../shared/services/analytics';
import { sanitizeImmersionLog } from '../shared/services/storageMigration';
import type { ImmersionLog } from '../shared/types/immersion';

function makeLog(overrides: Partial<ImmersionLog> = {}): ImmersionLog {
  return {
    id: 'c-1',
    category: 'listening_active',
    media: 'anime',
    durationMinutes: 30,
    createdAt: '2026-12-20T10:00:00.000Z',
    dateKey: '2026-12-20',
    language: 'ja',
    ...overrides,
  };
}

describe('Comprehension Pulse (KTL-020)', () => {
  test('returns empty summary when no logs have comprehension scores', () => {
    const pulse = getComprehensionPulse([makeLog({ id: 'no-score' })]);
    expect(pulse.ratedSessions).toBe(0);
    expect(pulse.avgPercent).toBe(0);
    expect(pulse.deltaPercent).toBeNull();
    expect(pulse.recentTrend).toHaveLength(0);
    expect(pulse.byMedia).toHaveLength(0);
  });

  test('computes average %, positive delta, date grouping (max 8), and language filter', () => {
    const logs: ImmersionLog[] = [
      makeLog({ id: '1', dateKey: '2026-12-10', createdAt: '2026-12-10T10:00:00Z', comprehension: 2, media: 'anime' }),
      makeLog({ id: '2', dateKey: '2026-12-11', createdAt: '2026-12-11T10:00:00Z', comprehension: 2, media: 'anime' }),
      makeLog({ id: '3', dateKey: '2026-12-12', createdAt: '2026-12-12T10:00:00Z', comprehension: 4, media: 'podcast' }),
      makeLog({ id: '4', dateKey: '2026-12-13', createdAt: '2026-12-13T10:00:00Z', comprehension: 4, media: 'podcast' }),
      // Different language should be excluded when filtering by 'ja'
      makeLog({ id: 'en-1', language: 'en', dateKey: '2026-12-14', createdAt: '2026-12-14T10:00:00Z', comprehension: 5, media: 'youtube' }),
    ];

    const jaPulse = getComprehensionPulse(logs, 'ja');
    expect(jaPulse.ratedSessions).toBe(4);
    expect(jaPulse.avgPercent).toBe(60); // (2+2+4+4)/4 = 3 -> 60%
    expect(jaPulse.deltaPercent).toBe(40); // recent avg 80% - earlier avg 40%
    expect(jaPulse.byMedia.map((m) => m.media)).toEqual(['podcast', 'anime']);

    const allPulse = getComprehensionPulse(logs);
    expect(allPulse.ratedSessions).toBe(5);
  });

  test('limits trend points to the latest 8 days', () => {
    const logs: ImmersionLog[] = Array.from({ length: 10 }, (_, idx) => {
      const day = String(idx + 1).padStart(2, '0');
      return makeLog({
        id: `d-${idx}`,
        dateKey: `2026-12-${day}`,
        createdAt: `2026-12-${day}T10:00:00Z`,
        comprehension: 3,
      });
    });

    const pulse = getComprehensionPulse(logs, 'ja');
    expect(pulse.recentTrend).toHaveLength(8);
    expect(pulse.recentTrend[0].dateKey).toBe('2026-12-03');
    expect(pulse.recentTrend[7].dateKey).toBe('2026-12-10');
  });

  test('sanitizeImmersionLog accepts 1..5 and drops invalid comprehension values', () => {
    const valid = sanitizeImmersionLog({ ...makeLog(), comprehension: 4 });
    expect(valid?.comprehension).toBe(4);

    const low = sanitizeImmersionLog({ ...makeLog(), comprehension: 0 });
    expect(low?.comprehension).toBeUndefined();

    const high = sanitizeImmersionLog({ ...makeLog(), comprehension: 6 });
    expect(high?.comprehension).toBeUndefined();

    const bad = sanitizeImmersionLog({ ...makeLog(), comprehension: 'great' });
    expect(bad?.comprehension).toBeUndefined();
  });
});
