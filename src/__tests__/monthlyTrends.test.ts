import { describe, expect, it } from '@rstest/core';

import {
  buildMonthlyComparison,
  formatMonthShort,
  getDaysInMonth,
  shiftMonthKey,
} from '../features/stats/logic/monthlyTrends';
import type { ImmersionLog } from '../shared/types/immersion';

const makeLog = (overrides: Partial<ImmersionLog>): ImmersionLog => ({
  id: 'm1',
  category: 'listening_active',
  media: 'anime',
  durationMinutes: 60,
  createdAt: '2026-12-10T10:00:00.000Z',
  dateKey: '2026-12-10',
  language: 'ja',
  ...overrides,
});

describe('monthlyTrends (KTL-040)', () => {
  it('shifts month keys and computes days in month accurately', () => {
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12');
    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01');
    expect(formatMonthShort('2026-12')).toBe('Des');
    expect(getDaysInMonth('2024-02')).toBe(29);
    expect(getDaysInMonth('2026-02')).toBe(28);
  });

  it('builds MoM deltas and 6/12 month series', () => {
    const logs: ImmersionLog[] = [
      makeLog({ id: '1', dateKey: '2026-12-01', durationMinutes: 120, comprehension: 4 }),
      makeLog({ id: '2', dateKey: '2026-12-10', durationMinutes: 180, comprehension: 5 }),
      makeLog({ id: '3', dateKey: '2026-11-05', durationMinutes: 100, comprehension: 3 }),
      makeLog({ id: '4', dateKey: '2026-11-20', durationMinutes: 100, comprehension: 4 }),
      makeLog({ id: '5', dateKey: '2026-12-05', language: 'en', durationMinutes: 90 }),
    ];

    const summary = buildMonthlyComparison(logs, '2026-12-10', 6, 'ja');
    expect(summary.series).toHaveLength(6);
    expect(summary.current.totalMinutes).toBe(300);
    expect(summary.previous.totalMinutes).toBe(200);
    expect(summary.totalMinutesDelta.direction).toBe('up');
    expect(summary.totalMinutesDelta.label).toBe('+50%');
    expect(summary.current.avgComprehension).toBe(4.5);
    expect(summary.previous.avgComprehension).toBe(3.5);
    expect(summary.comprehensionDelta.label).toBe('+1.0');

    const summary12 = buildMonthlyComparison(logs, '2026-12-10', 12);
    expect(summary12.series).toHaveLength(12);
    expect(summary12.current.totalMinutes).toBe(390);
  });
});
