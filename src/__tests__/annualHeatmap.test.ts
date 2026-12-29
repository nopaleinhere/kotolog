import { describe, expect, test } from '@rstest/core';

import { getAnnualHeatmap, shiftDateKey } from '../shared/services/analytics';
import type { ImmersionLog } from '../shared/types/immersion';

function makeLog(overrides: Partial<ImmersionLog> = {}): ImmersionLog {
  return {
    id: 'ah-1',
    category: 'listening_active',
    media: 'anime',
    durationMinutes: 30,
    createdAt: '2026-12-24T10:00:00.000Z',
    dateKey: '2026-12-24',
    language: 'ja',
    ...overrides,
  };
}

describe('Annual Heatmap 365 Days (KTL-021)', () => {
  test('generates 365 calendar days aligned into week columns', () => {
    const summary = getAnnualHeatmap([], '2026-12-24', 60);
    const allCells = summary.weeks.flat().filter((c) => c !== null);
    expect(summary.totalDays).toBe(365);
    expect(allCells).toHaveLength(365);
    expect(allCells[allCells.length - 1]?.dateKey).toBe('2026-12-24');
    expect(allCells[allCells.length - 1]?.isToday).toBe(true);
    expect(summary.activeDays).toBe(0);
    expect(summary.goalHitDays).toBe(0);
    expect(summary.totalMinutes).toBe(0);
  });

  test('assigns intensity levels 0..4 based on daily goal ratio', () => {
    const today = '2026-12-24';
    const d1 = shiftDateKey(today, -1);
    const d2 = shiftDateKey(today, -2);
    const d3 = shiftDateKey(today, -3);
    const logs: ImmersionLog[] = [
      makeLog({ id: 'l1', dateKey: today, durationMinutes: 60 }), // 100% -> 4
      makeLog({ id: 'l2', dateKey: d1, durationMinutes: 45 }), // 75% -> 3
      makeLog({ id: 'l3', dateKey: d2, durationMinutes: 25 }), // 41% -> 2
      makeLog({ id: 'l4', dateKey: d3, durationMinutes: 10 }), // 16% -> 1
    ];

    const summary = getAnnualHeatmap(logs, today, 60);
    const map = new Map(
      summary.weeks
        .flat()
        .filter((c) => c !== null)
        .map((c) => [c!.dateKey, c!]),
    );
    expect(map.get(today)?.level).toBe(4);
    expect(map.get(d1)?.level).toBe(3);
    expect(map.get(d2)?.level).toBe(2);
    expect(map.get(d3)?.level).toBe(1);
    expect(map.get(shiftDateKey(today, -4))?.level).toBe(0);
    expect(summary.activeDays).toBe(4);
    expect(summary.goalHitDays).toBe(1);
    expect(summary.totalMinutes).toBe(140);
  });

  test('filters logs by language when specified', () => {
    const today = '2026-12-24';
    const logs: ImmersionLog[] = [
      makeLog({ id: 'ja-1', language: 'ja', dateKey: today, durationMinutes: 60 }),
      makeLog({ id: 'en-1', language: 'en', dateKey: today, durationMinutes: 30 }),
    ];

    const jaOnly = getAnnualHeatmap(logs, today, 60, 'ja');
    expect(jaOnly.totalMinutes).toBe(60);
    expect(jaOnly.goalHitDays).toBe(1);

    const all = getAnnualHeatmap(logs, today, 60);
    expect(all.totalMinutes).toBe(90);
  });
});
