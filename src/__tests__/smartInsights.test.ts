import { describe, expect, it } from '@rstest/core';

import { computeSmartInsights } from '../features/stats/logic/smartInsights';
import type { ImmersionLog } from '../shared/types/immersion';

describe('KTL-031 smart immersion insights', () => {
  it('returns helpful onboarding guidance when there are no logs', () => {
    const res = computeSmartInsights([]);
    expect(res.totalSessions).toBe(0);
    expect(res.peakHourBlock).toBeNull();
    expect(res.topComprehensionMedia).toBeNull();
    expect(res.refoldStage.code).toBe('Stage 1A');
    expect(res.recommendations.length).toBeGreaterThanOrEqual(2);
  });

  it('identifies peak hour block, top comprehension media, and active/passive balance', () => {
    const logs: ImmersionLog[] = [
      {
        id: '1',
        category: 'listening_active',
        media: 'anime',
        durationMinutes: 60,
        createdAt: '2026-12-28T20:00:00',
        dateKey: '2026-12-28',
        language: 'ja',
        comprehension: 4,
      },
      {
        id: '2',
        category: 'listening_passive',
        media: 'podcast',
        durationMinutes: 30,
        createdAt: '2026-12-28T21:00:00',
        dateKey: '2026-12-28',
        language: 'ja',
        comprehension: 2,
      },
      {
        id: '3',
        category: 'reading_intensive',
        media: 'manga',
        durationMinutes: 30,
        createdAt: '2026-12-28T08:00:00',
        dateKey: '2026-12-28',
        language: 'ja',
        comprehension: 5,
      },
    ];

    const res = computeSmartInsights(logs, 'ja');
    expect(res.totalSessions).toBe(3);
    expect(res.totalMinutes).toBe(120);
    expect(res.peakHourBlock?.id).toBe('night');
    expect(res.peakHourBlock?.sharePercent).toBe(75);
    expect(res.topComprehensionMedia?.media).toBe('manga');
    expect(res.topComprehensionMedia?.avgPercent).toBe(100);
    expect(res.challengingMedia?.media).toBe('podcast');
    expect(res.activePassive.activePercent).toBe(75);
    expect(res.activePassive.passivePercent).toBe(25);
    expect(res.recommendations.length).toBe(3);
  });
});
