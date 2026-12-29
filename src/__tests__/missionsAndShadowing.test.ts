import { describe, expect, test } from '@rstest/core';

import {
  formatAudioSeconds,
  getDailyMissionProgress,
  getDailyMissions,
  MISSION_POOL,
} from '../features/dashboard/logic/missionsAndShadowing';

describe('Real-World Missions & Shadowing service (KTL-025)', () => {
  test('provides a rich pool of varied missions and shuffles via rerollSeed', () => {
    expect(MISSION_POOL.length).toBeGreaterThanOrEqual(20);
    const first = getDailyMissions('2026-12-24', 'ja', 0);
    const same = getDailyMissions('2026-12-24', 'ja', 0);
    const rerolled = getDailyMissions('2026-12-24', 'ja', 1);
    expect(first).toHaveLength(3);
    expect(new Set(first.map((m) => m.id)).size).toBe(3);
    expect(same.map((m) => m.id)).toEqual(first.map((m) => m.id));
    expect(rerolled.map((m) => m.id)).not.toEqual(first.map((m) => m.id));
  });

  test('computes daily mission completion progress accurately', () => {
    const missions = getDailyMissions('2026-12-24', 'ja');
    const progress = getDailyMissionProgress('2026-12-24', 'ja', {
      '2026-12-24': [missions[0].id, missions[2].id],
    });
    expect(progress.completedCount).toBe(2);
    expect(progress.totalCount).toBe(3);
    expect(progress.percent).toBe(67);
  });

  test('formats recording/playback seconds as mm:ss', () => {
    expect(formatAudioSeconds(0)).toBe('00:00');
    expect(formatAudioSeconds(65)).toBe('01:05');
    expect(formatAudioSeconds(-4)).toBe('00:00');
  });
});
