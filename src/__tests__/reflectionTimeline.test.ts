import { describe, expect, it } from '@rstest/core';

import {
  buildJourneyTimeline,
  deleteWeeklyReflectionInList,
  formatWeekLabel,
  getIsoWeekKey,
  sanitizeWeeklyReflections,
  upsertWeeklyReflection,
} from '../features/stats/logic/reflectionTimeline';
import type { ImmersionLog, MediaLibraryItem } from '../shared/types/immersion';

describe('reflectionTimeline (KTL-043)', () => {
  it('computes ISO week key and label', () => {
    const wk = getIsoWeekKey('2026-12-29');
    expect(/^\d{4}-W\d{2}$/.test(wk)).toBe(true);
    expect(formatWeekLabel('2026-W53')).toBe('Minggu 53 • 2026');
  });

  it('upserts, sanitizes, and deletes weekly reflections', () => {
    let list = upsertWeeklyReflection([], {
      weekKey: '2026-W53',
      language: 'ja',
      easierNow: 'Paham dialog santai',
      nextWeekGoal: 'Baca 2 bab manga',
    });
    expect(list).toHaveLength(1);

    list = upsertWeeklyReflection(list, {
      id: list[0].id,
      weekKey: '2026-W53',
      language: 'ja',
      easierNow: 'Paham dialog anime tanpa sub',
      nextWeekGoal: 'Baca 3 bab manga',
    });
    expect(list[0].easierNow).toBe('Paham dialog anime tanpa sub');

    const cleaned = sanitizeWeeklyReflections([...list, { invalid: true }]);
    expect(cleaned).toHaveLength(1);

    expect(deleteWeeklyReflectionInList(cleaned, cleaned[0].id)).toHaveLength(0);
  });

  it('builds milestone timeline chronologically (newest first)', () => {
    const logs: ImmersionLog[] = [
      {
        id: '1',
        category: 'listening_active',
        media: 'anime',
        durationMinutes: 600,
        createdAt: '2026-12-01T10:00:00.000Z',
        dateKey: '2026-12-01',
        language: 'ja',
      },
    ];
    const library: MediaLibraryItem[] = [
      {
        id: 'lib1',
        title: 'Frieren',
        language: 'ja',
        media: 'anime',
        category: 'listening_active',
        status: 'completed',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z',
      },
    ];

    const timeline = buildJourneyTimeline(logs, library, 7, 'ja');
    const ids = timeline.map((t) => t.id);
    expect(ids).toContain('ms_first_session');
    expect(ids).toContain('ms_hours_10');
    expect(ids).toContain('ms_first_series_done');
    expect(ids).toContain('ms_streak_7');
    expect(timeline[0].id).toBe('ms_first_series_done');
  });
});
