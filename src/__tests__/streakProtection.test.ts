import { describe, expect, it } from '@rstest/core';

import {
  getAnnualHeatmap,
  getCurrentStreak,
  getDateProtection,
  getHabitStats,
  getLongestStreak,
  getMonthlyFreezeUsage,
} from '../shared/services/analytics';
import {
  DEFAULT_STREAK_PROTECTION,
  migratePersistedState,
  sanitizeStreakProtection,
} from '../shared/services/storageMigration';
import type { ImmersionLog, StreakProtectionConfig } from '../shared/types/immersion';

function makeLog(dateKey: string, durationMinutes = 30): ImmersionLog {
  return {
    id: `log-${dateKey}`,
    category: 'listening_active',
    media: 'anime',
    durationMinutes,
    createdAt: `${dateKey}T12:00:00.000Z`,
    dateKey,
    language: 'ja',
    source: 'live_timer',
    verifiedLiveMinutes: durationMinutes,
  };
}

describe('KTL-030 streak protection (freeze & rest day)', () => {
  it('bridges current and longest streaks over frozen days without incrementing count', () => {
    const logs = [makeLog('2026-12-26'), makeLog('2026-12-28')];
    const protection: StreakProtectionConfig = {
      restWeekdays: [],
      frozenDateKeys: ['2026-12-27'],
      monthlyFreezeQuota: 2,
    };

    expect(getCurrentStreak(logs, '2026-12-28')).toBe(1);
    expect(getCurrentStreak(logs, '2026-12-28', protection)).toBe(2);
    expect(getLongestStreak(logs, protection)).toBe(2);
  });

  it('recognizes scheduled rest weekdays and computes monthly freeze quota', () => {
    // 2026-12-27 is Sunday (0)
    const protection: StreakProtectionConfig = {
      restWeekdays: [0],
      frozenDateKeys: ['2026-12-10', '2026-11-28'],
      monthlyFreezeQuota: 2,
    };
    expect(getDateProtection('2026-12-27', protection)).toBe('rest');
    expect(getDateProtection('2026-12-10', protection)).toBe('freeze');
    expect(getDateProtection('2026-12-28', protection)).toBeNull();
    expect(getMonthlyFreezeUsage('2026-12-28', protection)).toEqual({
      used: 1,
      quota: 2,
      remaining: 1,
    });
  });

  it('marks protected cells in habit and annual heatmaps and sanitizes storage', () => {
    const logs = [makeLog('2026-12-26'), makeLog('2026-12-28')];
    const protection: StreakProtectionConfig = {
      restWeekdays: [],
      frozenDateKeys: ['2026-12-27'],
      monthlyFreezeQuota: 2,
    };
    const habit = getHabitStats(logs, '2026-12-28', 60, protection);
    expect(habit.currentStreak).toBe(2);
    expect(habit.freezesUsedThisMonth).toBe(1);
    expect(habit.heatmap28d.find((c) => c.dateKey === '2026-12-27')?.protection).toBe('freeze');

    const annual = getAnnualHeatmap(logs, '2026-12-28', 60, 'ja', protection);
    expect(annual.protectedDays).toBeGreaterThanOrEqual(1);

    const sanitized = sanitizeStreakProtection({
      restWeekdays: [0, 3, 6, 9, -1, 0],
      frozenDateKeys: ['2026-12-27', 'invalid', '2026-12-27'],
      monthlyFreezeQuota: 99,
    });
    expect(sanitized.restWeekdays).toEqual([0, 3]);
    expect(sanitized.frozenDateKeys).toEqual(['2026-12-27']);
    expect(sanitized.monthlyFreezeQuota).toBe(10);

    const migrated = migratePersistedState({});
    expect(migrated.streakProtection).toEqual(DEFAULT_STREAK_PROTECTION);
  });
});
