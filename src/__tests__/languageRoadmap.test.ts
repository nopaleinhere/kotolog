import { describe, expect, it } from '@rstest/core';

import {
  computeLanguageRoadmap,
  getRoadmapFramework,
} from '../features/stats/logic/languageRoadmap';
import type { ImmersionLog } from '../shared/types/immersion';

function makeLog(
  id: string,
  language: 'ja' | 'ko' | 'en',
  durationMinutes: number,
  dateKey: string,
  comprehension?: number,
): ImmersionLog {
  return {
    id,
    language,
    category: 'listening_active',
    media: 'anime',
    durationMinutes,
    dateKey,
    createdAt: `${dateKey}T12:00:00.000Z`,
    comprehension,
  };
}

describe('languageRoadmap (KTL-050)', () => {
  it('maps languages to the right proficiency framework', () => {
    expect(getRoadmapFramework('ja')).toBe('JLPT');
    expect(getRoadmapFramework('ko')).toBe('TOPIK');
    expect(getRoadmapFramework('en')).toBe('CEFR');
    expect(getRoadmapFramework('fr')).toBe('CEFR');
  });

  it('calculates JLPT tier progress, comprehension pulse, and ETA', () => {
    const logs = [
      makeLog('l1', 'ja', 12000, '2026-12-01', 3), // 200h (past N5 150h, toward N4 350h)
      makeLog('l2', 'ja', 600, '2026-12-25', 4), // +10h in last 30d -> total 210h
    ];
    const result = computeLanguageRoadmap(logs, 'ja', '2026-12-30');
    expect(result.framework).toBe('JLPT');
    expect(result.currentTier?.code).toBe('N5');
    expect(result.nextTier?.code).toBe('N4');
    expect(result.totalHours).toBe(210);
    expect(result.remainingHours).toBe(140);
    expect(result.progressPercent).toBe(30); // (210-150)/(350-150)
    expect(result.avgComprehensionPercent).toBe(70);
    expect(result.estimatedDaysToNext).not.toBeNull();
    expect(result.estimatedDateKey).not.toBeNull();
  });

  it('handles top tier reached gracefully', () => {
    const logs = [makeLog('max', 'ja', 140000, '2026-12-20', 5)]; // 2333h > N1 2200h
    const result = computeLanguageRoadmap(logs, 'ja', '2026-12-30');
    expect(result.currentTier?.code).toBe('N1');
    expect(result.nextTier).toBeNull();
    expect(result.progressPercent).toBe(100);
    expect(result.remainingHours).toBe(0);
  });
});
