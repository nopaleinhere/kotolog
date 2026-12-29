import { describe, expect, it } from '@rstest/core';

import { evaluateAchievements } from '../features/profile/logic/achievements';
import {
  getCurrentStreak,
  getHabitStats,
  getLongestStreak,
  getTodayMinutes,
  getTotalMinutes,
  getVerifiedLiveMinutes,
} from '../shared/services/analytics';
import { migratePersistedState } from '../shared/services/storageMigration';
import { applyLogUpdate, createImmersionLogEntry } from '../state/useLogsSlice';
import type { ImmersionLog } from '../shared/types/immersion';

const TODAY = '2026-12-22';

function makeLog(overrides: Partial<ImmersionLog>): ImmersionLog {
  return {
    id: overrides.id ?? 'log-1',
    category: overrides.category ?? 'listening_active',
    media: overrides.media ?? 'anime',
    durationMinutes: overrides.durationMinutes ?? 30,
    createdAt: overrides.createdAt ?? '2026-12-22T12:00:00.000Z',
    dateKey: overrides.dateKey ?? TODAY,
    language: overrides.language ?? 'ja',
    ...overrides,
  };
}

describe('KTL-013 & KTL-016: Live Timer-only Achievement and Streak rules', () => {
  it('tags quick_log with 0 verified minutes and live_timer with full duration', () => {
    const quick = createImmersionLogEntry({
      category: 'listening_active',
      media: 'anime',
      durationMinutes: 45,
      endOfDayHour: 4,
      language: 'ja',
      now: new Date('2026-12-22T12:00:00.000Z'),
    });
    expect(quick.source).toBe('quick_log');
    expect(quick.verifiedLiveMinutes).toBe(0);
    expect(getVerifiedLiveMinutes(quick)).toBe(0);

    const live = createImmersionLogEntry({
      category: 'reading',
      media: 'manga',
      durationMinutes: 25,
      endOfDayHour: 4,
      language: 'ja',
      source: 'live_timer',
      now: new Date('2026-12-22T13:00:00.000Z'),
    });
    expect(live.source).toBe('live_timer');
    expect(live.verifiedLiveMinutes).toBe(25);
    expect(getVerifiedLiveMinutes(live)).toBe(25);
  });

  it('prevents Edit Sesi from increasing verifiedLiveMinutes and clamps downward', () => {
    const live = makeLog({
      id: 'live-1',
      durationMinutes: 20,
      source: 'live_timer',
      verifiedLiveMinutes: 20,
    });

    const inflated = applyLogUpdate(live, { durationMinutes: 90 });
    expect(inflated.durationMinutes).toBe(90);
    expect(inflated.verifiedLiveMinutes).toBe(20);
    expect(getVerifiedLiveMinutes(inflated)).toBe(20);

    const reduced = applyLogUpdate(inflated, { durationMinutes: 12 });
    expect(reduced.durationMinutes).toBe(12);
    expect(reduced.verifiedLiveMinutes).toBe(12);
    expect(getVerifiedLiveMinutes(reduced)).toBe(12);

    const quickEdited = applyLogUpdate(
      makeLog({
        id: 'quick-1',
        durationMinutes: 30,
        source: 'quick_log',
        verifiedLiveMinutes: 0,
      }),
      { durationMinutes: 120 },
    );
    expect(quickEdited.durationMinutes).toBe(120);
    expect(quickEdited.verifiedLiveMinutes).toBe(0);
  });

  it('does not advance achievements from quick_log, while live_timer and legacy logs count', () => {
    const quickOnly: ImmersionLog[] = [
      makeLog({
        id: 'q-1',
        durationMinutes: 600,
        source: 'quick_log',
        verifiedLiveMinutes: 0,
        media: 'anime',
        category: 'listening_active',
      }),
    ];

    const quickAch = evaluateAchievements(quickOnly, TODAY, 30);
    expect(quickAch.find((a) => a.id === 'first_step')?.unlocked).toBe(false);
    expect(quickAch.find((a) => a.id === 'hours_10')?.current).toBe(0);
    expect(quickAch.find((a) => a.id === 'marathon_day')?.current).toBe(0);
    expect(quickAch.find((a) => a.id === 'polymath_media')?.current).toBe(0);

    const liveAndLegacy: ImmersionLog[] = [
      makeLog({
        id: 'l-1',
        durationMinutes: 60,
        source: 'live_timer',
        verifiedLiveMinutes: 60,
        media: 'podcast',
        category: 'listening_passive',
      }),
      makeLog({
        id: 'legacy-1',
        durationMinutes: 30,
        media: 'manga',
        category: 'reading',
      }),
    ];
    const mixedAch = evaluateAchievements(liveAndLegacy, TODAY, 30);
    expect(mixedAch.find((a) => a.id === 'first_step')?.unlocked).toBe(true);
    expect(mixedAch.find((a) => a.id === 'polymath_media')?.current).toBe(2);
    expect(mixedAch.find((a) => a.id === 'balanced_refold')?.current).toBe(2);
  });

  it('keeps quick_log in total/today minutes but excludes it from streak and 28d heatmap', () => {
    const logs: ImmersionLog[] = [
      makeLog({
        id: 'q-today',
        dateKey: TODAY,
        durationMinutes: 45,
        source: 'quick_log',
        verifiedLiveMinutes: 0,
      }),
      makeLog({
        id: 'q-prev',
        dateKey: '2026-12-21',
        durationMinutes: 60,
        source: 'quick_log',
        verifiedLiveMinutes: 0,
      }),
      makeLog({
        id: 'l-prev2',
        dateKey: '2026-12-20',
        durationMinutes: 35,
        source: 'live_timer',
        verifiedLiveMinutes: 35,
      }),
    ];

    expect(getTotalMinutes(logs)).toBe(140);
    expect(getTodayMinutes(logs, TODAY)).toBe(45);
    expect(getCurrentStreak(logs, TODAY)).toBe(0);
    expect(getLongestStreak(logs)).toBe(1);

    const habit = getHabitStats(logs, TODAY, 30);
    expect(habit.loggedToday).toBe(false);
    expect(habit.totalActiveDays).toBe(1);
    expect(habit.heatmap28d[habit.heatmap28d.length - 1]?.minutes).toBe(0);
    expect(habit.heatmap28d[habit.heatmap28d.length - 1]?.level).toBe(0);
    expect(habit.heatmap28d[habit.heatmap28d.length - 3]?.minutes).toBe(35);
    expect(habit.heatmap28d[habit.heatmap28d.length - 3]?.level).toBe(3);
  });

  it('migrates source, verifiedLiveMinutes, focusDndEnabled, and timerSoundEnabled safely', () => {
    const migrated = migratePersistedState({
      schemaVersion: 2,
      logs: [
        {
          id: 'm-1',
          category: 'reading',
          media: 'novel',
          durationMinutes: 30,
          createdAt: '2026-12-22T09:00:00.000Z',
          dateKey: TODAY,
          source: 'live_timer',
          verifiedLiveMinutes: 99,
        },
        {
          id: 'm-2',
          category: 'listening_active',
          media: 'youtube',
          durationMinutes: 20,
          createdAt: '2026-12-22T10:00:00.000Z',
          dateKey: TODAY,
          source: 'quick_log',
        },
      ],
      settings: {
        theme: 'midnight',
        focusDndEnabled: false,
      },
    });

    expect(migrated.logs[0].source).toBe('live_timer');
    expect(migrated.logs[0].verifiedLiveMinutes).toBe(30);
    expect(migrated.logs[1].source).toBe('quick_log');
    expect(migrated.logs[1].verifiedLiveMinutes).toBe(0);
    expect(migrated.settings.focusDndEnabled).toBe(false);
    expect(migrated.settings.timerSoundEnabled).toBe(true);
  });
});
